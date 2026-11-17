import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, afterAll, expect, it } from 'vitest';

let db: PGlite;
const admin = randomUUID();
const service = randomUUID();
const token = Buffer.alloc(32, 3);
const csrf = Buffer.alloc(32, 4);
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    "CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE TABLE public.v1_sentinel(value text); INSERT INTO public.v1_sentinel VALUES ('kept');",
  );
  const base = await readFile('supabase/drafts/v2-isolated-schema.sql', 'utf8');
  await db.exec(base.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  const draft = await readFile('supabase/drafts/v2-authority-contract.sql', 'utf8');
  expect(draft.trimEnd().endsWith('ROLLBACK;')).toBe(true);
  await db.exec(draft);
  expect(
    (await db.query("SELECT 1 FROM pg_roles WHERE rolname='v2_operation_owner'")).rows,
  ).toEqual([]);
  await db.exec(draft.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  await db.query(
    "INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES ($1,'synthetic','synthetic',true)",
    [admin],
  );
  await db.query(
    `INSERT INTO v2.server_sessions(token_digest,admin_id,admin_epoch,csrf_digest,secret_envelope,key_version,last_seen_at,idle_expires_at,absolute_expires_at)
    VALUES ($1,$2,1,$3,decode('aa','hex'),'synthetic',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP+interval '20 minutes',CURRENT_TIMESTAMP+interval '1 hour')`,
    [token, admin, csrf],
  );
  await db.query("INSERT INTO v2.content_items(id,kind) VALUES ($1,'service')", [service]);
  await db.query(
    `INSERT INTO v2.publication_revisions(content_id,revision,kind,title,slug,summary,description,category,image_static_path)
    VALUES ($1,1,'service','Public','public','Summary','Description','Metal','/images/workshop.jpg')`,
    [service],
  );
  await db.query(
    "UPDATE v2.content_items SET visibility='published',current_revision=1,last_revision=1 WHERE id=$1",
    [service],
  );
  // Synthetic operation proves the helper is called inside its definer transaction.
  await db.exec(`CREATE FUNCTION v2.test_admin_binding(bytea,bytea) RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS 'SELECT v2.require_admin($1,$2)';
    ALTER FUNCTION v2.test_admin_binding(bytea,bytea) OWNER TO v2_operation_owner;
    REVOKE ALL ON FUNCTION v2.test_admin_binding(bytea,bytea) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION v2.test_admin_binding(bytea,bytea) TO v2_admin_runtime;`);
}, 30000);
afterAll(async () => {
  await db?.close();
});

async function asRole<T>(role: string, run: () => Promise<T>): Promise<T> {
  // Fixed test literals only; changing session authorization avoids superuser SET ROLE escape.
  if (!/^(anon|authenticated|service_role|v2_(public|admin|session)_runtime)$/.test(role))
    throw new Error('Invalid fixture role');
  await db.exec(`SET SESSION AUTHORIZATION ${role}`);
  try {
    return await run();
  } finally {
    await db.exec('SET SESSION AUTHORIZATION postgres');
  }
}

it('uses nonlogin nonbypass owners, without runtime memberships or direct private reads', async () => {
  const owners = (
    await db.query<{ rolcanlogin: boolean; rolsuper: boolean; rolbypassrls: boolean }>(
      "SELECT rolcanlogin,rolsuper,rolbypassrls FROM pg_roles WHERE rolname IN ('v2_schema_owner','v2_operation_owner')",
    )
  ).rows;
  expect(owners).toHaveLength(2);
  expect(owners.every((row) => !row.rolcanlogin && !row.rolsuper && !row.rolbypassrls)).toBe(true);
  for (const role of [
    'anon',
    'authenticated',
    'service_role',
    'v2_public_runtime',
    'v2_admin_runtime',
    'v2_session_runtime',
  ]) {
    await asRole(role, async () => {
      await expect(
        db.query('SELECT secret_envelope FROM v2.server_sessions'),
      ).rejects.toMatchObject({ code: '42501' });
      await expect(db.exec('SET ROLE v2_operation_owner')).rejects.toMatchObject({ code: '42501' });
      await expect(db.query('SELECT * FROM public.v1_sentinel')).rejects.toMatchObject({
        code: '42501',
      });
    });
  }
  expect((await db.query('SELECT value FROM public.v1_sentinel')).rows).toEqual([
    { value: 'kept' },
  ]);
});

it('exposes only current valid published DTOs, never table access', async () => {
  await asRole('v2_public_runtime', async () => {
    const data = (
      await db.query<{ value: unknown }>("SELECT v2.read_public_content('service') AS value")
    ).rows;
    expect(data).toHaveLength(1);
    expect(data[0].value).toMatchObject({ id: service, title: 'Public', kind: 'service' });
    expect(data[0].value).not.toHaveProperty('provider_subject');
    await expect(db.query('SELECT * FROM v2.publication_revisions')).rejects.toMatchObject({
      code: '42501',
    });
    await expect(db.query('SELECT v2.require_admin($1,$2)', [token, csrf])).rejects.toMatchObject({
      code: '42501',
    });
  });
  await db.query("UPDATE v2.content_items SET visibility='hidden' WHERE id=$1", [service]);
  await asRole('v2_public_runtime', async () =>
    expect((await db.query("SELECT v2.read_public_content('service')")).rows).toEqual([]),
  );
});

it('binds admin operation to token, csrf, epoch and current active session without exposing envelope', async () => {
  await asRole('v2_admin_runtime', async () => {
    expect(
      (await db.query('SELECT v2.test_admin_binding($1,$2) AS id', [token, csrf])).rows,
    ).toEqual([{ id: admin }]);
    await expect(
      db.query('SELECT v2.test_admin_binding($1,$2)', [Buffer.alloc(32), csrf]),
    ).rejects.toMatchObject({ code: '28000' });
    await expect(
      db.query('SELECT v2.test_admin_binding($1,$2)', [token, Buffer.alloc(32)]),
    ).rejects.toMatchObject({ code: '28000' });
  });
  await db.query('UPDATE v2.designated_admin SET auth_epoch=2 WHERE id=$1', [admin]);
  await asRole('v2_admin_runtime', async () => {
    await expect(
      db.query('SELECT v2.test_admin_binding($1,$2)', [token, csrf]),
    ).rejects.toMatchObject({ code: '28000' });
  });
  await db.query('UPDATE v2.designated_admin SET auth_epoch=1 WHERE id=$1', [admin]);
  await db.query('UPDATE v2.server_sessions SET revoked_at=clock_timestamp()');
  await asRole('v2_admin_runtime', async () => {
    await expect(
      db.query('SELECT v2.test_admin_binding($1,$2)', [token, csrf]),
    ).rejects.toMatchObject({ code: '28000' });
  });
});

it('has no PUBLIC function execution and rejects browser runtime operation calls', async () => {
  for (const role of ['anon', 'authenticated', 'service_role']) {
    await asRole(role, async () => {
      await expect(db.query("SELECT v2.read_public_content('service')")).rejects.toMatchObject({
        code: '42501',
      });
      await expect(
        db.query('SELECT v2.test_admin_binding($1,$2)', [token, csrf]),
      ).rejects.toMatchObject({ code: '42501' });
    });
  }
  expect(
    (
      await db.query(
        "SELECT has_function_privilege('anon','v2.require_admin(bytea,bytea)','EXECUTE') AS allowed",
      )
    ).rows,
  ).toEqual([{ allowed: false }]);
  expect(
    (
      await db.query(
        "SELECT pg_has_role('v2_operation_owner','v2_schema_owner','MEMBER') AS allowed",
      )
    ).rows,
  ).toEqual([{ allowed: false }]);
  expect(
    (
      await db.query(
        "SELECT has_function_privilege('v2_admin_runtime','v2.require_admin(bytea,bytea)','EXECUTE') AS allowed",
      )
    ).rows,
  ).toEqual([{ allowed: false }]);
});

it('fails closed on inactive, expired or malformed sessions while broker never reads tokens', async () => {
  await db.query('UPDATE v2.server_sessions SET revoked_at=NULL');
  await asRole('v2_session_runtime', async () => {
    expect((await db.query('SELECT v2.require_admin($1) AS id', [token])).rows).toEqual([
      { id: admin },
    ]);
    await expect(db.query('SELECT v2.require_admin($1)', [Buffer.alloc(3)])).rejects.toMatchObject({
      code: '28000',
    });
    await expect(
      db.query('SELECT v2.require_admin($1,$2)', [token, Buffer.alloc(2)]),
    ).rejects.toMatchObject({ code: '28000' });
    await expect(db.query('SELECT token_digest FROM v2.server_sessions')).rejects.toMatchObject({
      code: '42501',
    });
  });
  await db.query('UPDATE v2.designated_admin SET active=false');
  await asRole('v2_session_runtime', async () => {
    await expect(db.query('SELECT v2.require_admin($1)', [token])).rejects.toMatchObject({
      code: '28000',
    });
  });
  await db.query('UPDATE v2.designated_admin SET active=true');
  await db.exec(
    "UPDATE v2.server_sessions SET created_at=CURRENT_TIMESTAMP-interval '20 minutes',last_seen_at=CURRENT_TIMESTAMP-interval '10 minutes',idle_expires_at=CURRENT_TIMESTAMP-interval '1 minute';",
  );
  await asRole('v2_session_runtime', async () => {
    await expect(db.query('SELECT v2.require_admin($1)', [token])).rejects.toMatchObject({
      code: '28000',
    });
  });
  expect(
    (
      await db.query(`SELECT p.prosecdef,p.proconfig,r.rolname FROM pg_proc p
    JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles r ON r.oid=p.proowner
    WHERE n.nspname='v2' AND p.proname IN ('require_admin','read_public_content')`)
    ).rows,
  ).toEqual(
    expect.arrayContaining([
      { prosecdef: true, proconfig: ['search_path=pg_catalog'], rolname: 'v2_operation_owner' },
    ]),
  );
});
