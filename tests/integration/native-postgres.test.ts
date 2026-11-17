import { Client } from 'pg';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import {
  publishPostgresContent,
  submitPostgresContact,
  transitionPostgresContent,
  type TransactionClient,
} from '../../src/lib/postgres-transactions';

// Deliberately no DATABASE_URL/.env or configurable host: this suite can only reach
// the separately initialized disposable loopback cluster, never the live target.
const clients: Client[] = [];
const pendingGates = new Set<() => void>();
const images = new Set(['/images/workshop.jpg']);
let a: Client;
let b: Client;
let observer: Client;
const fingerprint = {
  fingerprintKey: new Uint8Array(32).fill(7),
  fingerprintKeyVersion: 'native-test',
};
function asTransaction(client: Client): TransactionClient {
  return {
    query: async <T extends Record<string, unknown>>(sql: string, values?: readonly unknown[]) => {
      const result = await client.query<T>(sql, values ? [...values] : undefined);
      return { rows: result.rows };
    },
  };
}
beforeAll(async () => {
  const password = (await readFile('.artifacts/native-pg/bootstrap-password', 'utf8')).trim();
  for (let i = 0; i < 3; i++) {
    const client = new Client({
      host: '127.0.0.1',
      port: 15432,
      database: 'v2_local_rehearsal',
      user: 'v2_local_owner',
      password,
      connectionTimeoutMillis: 3000,
      query_timeout: 8000,
      application_name: 'v2-disposable-concurrency',
    });
    clients.push(client);
    await client.connect();
  }
  [a, b, observer] = clients;
  const pids = await Promise.all(
    clients.map((c) => c.query('SELECT pg_backend_pid() AS pid,current_database() AS db')),
  );
  expect(new Set(pids.map((r) => r.rows[0].pid)).size).toBe(3);
  expect(pids.every((r) => r.rows[0].db === 'v2_local_rehearsal')).toBe(true);
  // This suite is for a fresh, dedicated database; never adopt an existing V2 schema.
  await observer.query(
    `DO $roles$ DECLARE role_name text; BEGIN
      FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
          EXECUTE format('CREATE ROLE %I',role_name);
        END IF;
      END LOOP;
    END $roles$;
    CREATE TABLE public.v1_sentinel(value text); INSERT INTO public.v1_sentinel VALUES ('unchanged');`,
  );
  const ddl = await readFile('supabase/drafts/v2-isolated-schema.sql', 'utf8');
  expect(ddl.trimEnd().endsWith('ROLLBACK;')).toBe(true);
  // Test-only copy; the checked-in draft and live authority remain unchanged.
  await observer.query(ddl.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
});
afterAll(async () => {
  await Promise.all(clients.map((c) => c.end()));
});
afterEach(async () => {
  for (const proceed of pendingGates) proceed();
  pendingGates.clear();
  await Promise.all(clients.map((client) => client.query('ROLLBACK')));
});

async function draft() {
  const id = randomUUID();
  await observer.query("INSERT INTO v2.content_items(id,kind) VALUES ($1,'service')", [id]);
  await observer.query('INSERT INTO v2.content_slug_claims VALUES ($1,$2)', [`s-${id}`, id]);
  await observer.query(
    `INSERT INTO v2.content_drafts(content_id,title,slug,summary,description,category,image_static_path)
    VALUES ($1,'Hàn sắt',$2,'Tư vấn','Công việc cơ khí','Hàn','/images/workshop.jpg')`,
    [id, `s-${id}`],
  );
  return id;
}
function holdCommit(client: Client) {
  let reached!: () => void;
  let proceed!: () => void;
  const ready = new Promise<void>((r) => {
    reached = r;
  });
  const gate = new Promise<void>((r) => {
    proceed = r;
  });
  pendingGates.add(proceed);
  const base = asTransaction(client);
  return {
    ready,
    proceed,
    client: {
      async query<T extends Record<string, unknown>>(sql: string, values?: readonly unknown[]) {
        if (sql === 'COMMIT') {
          reached();
          await gate;
        }
        return base.query<T>(sql, values);
      },
    } satisfies TransactionClient,
  };
}
async function untilReady(held: ReturnType<typeof holdCommit>, operation: Promise<unknown>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      held.ready,
      operation.then(() => {
        throw new Error('Operation completed before barrier');
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Commit barrier timeout')), 4000);
      }),
    ]);
  } catch (error) {
    held.proceed();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
async function waitForLock(client: Client) {
  const pid = (await client.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  // Resolve PID BEFORE starting its blocked statement (caller passes pre-captured below).
  return pid;
}
async function observeLock(pid: number) {
  const deadline = Date.now() + 4000;
  while (Date.now() < deadline) {
    const r = await observer.query('SELECT wait_event_type FROM pg_stat_activity WHERE pid=$1', [
      pid,
    ]);
    if (r.rows[0]?.wait_event_type === 'Lock') return;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error('Expected independent backend lock wait was not observed');
}

it('C01: simultaneous publish serializes, one stale writer and exactly one revision', async () => {
  const id = await draft();
  const pid = await waitForLock(b);
  const held = holdCommit(a);
  const first = publishPostgresContent(held.client, { id, version: 1 }, images);
  await untilReady(held, first);
  const second = publishPostgresContent(asTransaction(b), { id, version: 1 }, images).then(
    (value) => ({ value }),
    (error) => ({ error }),
  );
  try {
    await observeLock(pid);
  } finally {
    held.proceed();
  }
  await expect(first).resolves.toMatchObject({ revision: 1, version: 2 });
  expect(await second).toMatchObject({ error: { code: 'VERSION_CONFLICT' } });
  expect(
    (
      await observer.query('SELECT revision FROM v2.publication_revisions WHERE content_id=$1', [
        id,
      ])
    ).rows,
  ).toHaveLength(1);
});

it('C06: two equal concurrent submissions commit one contact and return the same receipt', async () => {
  const id = await draft();
  await publishPostgresContent(asTransaction(observer), { id, version: 1 }, images);
  const input = {
    name: 'Người thử',
    phone: '0912345678',
    serviceId: id,
    serviceRevision: 1,
    description: 'Cần tư vấn',
    location: '',
    timeframe: '',
  };
  const key = `native-${randomUUID()}`;
  const pid = await waitForLock(b);
  const held = holdCommit(a);
  const first = submitPostgresContact(held.client, input, key, fingerprint);
  await untilReady(held, first);
  const second = submitPostgresContact(asTransaction(b), input, key, fingerprint).then(
    (value) => ({ value }),
    (error) => ({ error }),
  );
  try {
    await observeLock(pid);
  } finally {
    held.proceed();
  }
  expect(await second).toEqual({ value: await first });
  expect(
    (await observer.query('SELECT id FROM v2.contact_requests WHERE service_id=$1', [id])).rows,
  ).toHaveLength(1);
});

it('C05: submit waiting behind hide cannot accept a hidden service', async () => {
  const id = await draft();
  await publishPostgresContent(asTransaction(observer), { id, version: 1 }, images);
  const input = {
    name: 'Người thử',
    phone: '0912345678',
    serviceId: id,
    serviceRevision: 1,
    description: 'Cần tư vấn',
    location: '',
    timeframe: '',
  };
  const held = holdCommit(a);
  const pid = await waitForLock(b);
  const first = transitionPostgresContent(held.client, { id, version: 2, action: 'hide' });
  await untilReady(held, first);
  const second = submitPostgresContact(
    asTransaction(b),
    input,
    `native-${randomUUID()}`,
    fingerprint,
  ).then(
    (value) => ({ value }),
    (error) => ({ error }),
  );
  try {
    await observeLock(pid);
  } finally {
    held.proceed();
  }
  await first;
  expect(await second).toMatchObject({ error: { code: 'SERVICE_UNAVAILABLE' } });
  expect(
    (await observer.query('SELECT id FROM v2.contact_requests WHERE service_id=$1', [id])).rows,
  ).toHaveLength(0);
  expect((await observer.query('SELECT value FROM public.v1_sentinel')).rows).toEqual([
    { value: 'unchanged' },
  ]);
});

it('C04: submit waiting behind a new publication requires customer recheck', async () => {
  const id = await draft();
  await publishPostgresContent(asTransaction(observer), { id, version: 1 }, images);
  const input = {
    name: 'Người thử',
    phone: '0912345678',
    serviceId: id,
    serviceRevision: 1,
    description: 'Cần tư vấn',
    location: '',
    timeframe: '',
  };
  const held = holdCommit(a);
  const pid = await waitForLock(b);
  const first = publishPostgresContent(held.client, { id, version: 2 }, images);
  await untilReady(held, first);
  const second = submitPostgresContact(
    asTransaction(b),
    input,
    `native-${randomUUID()}`,
    fingerprint,
  ).then(
    (value) => ({ value }),
    (error) => ({ error }),
  );
  try {
    await observeLock(pid);
  } finally {
    held.proceed();
  }
  await first;
  expect(await second).toMatchObject({
    error: { code: 'SERVICE_CHANGED', service: { revision: 2 } },
  });
  expect(
    (await observer.query('SELECT id FROM v2.contact_requests WHERE service_id=$1', [id])).rows,
  ).toHaveLength(0);
});

it('C07: a concurrent key replay with a different payload cannot replace the winner', async () => {
  const id = await draft();
  await publishPostgresContent(asTransaction(observer), { id, version: 1 }, images);
  const input = {
    name: 'Người thử',
    phone: '0912345678',
    serviceId: id,
    serviceRevision: 1,
    description: 'Yêu cầu ban đầu',
    location: '',
    timeframe: '',
  };
  const held = holdCommit(a);
  const pid = await waitForLock(b);
  const key = `native-${randomUUID()}`;
  const first = submitPostgresContact(held.client, input, key, fingerprint);
  await untilReady(held, first);
  const second = submitPostgresContact(
    asTransaction(b),
    { ...input, description: 'Nội dung khác' },
    key,
    fingerprint,
  ).then(
    (value) => ({ value }),
    (error) => ({ error }),
  );
  try {
    await observeLock(pid);
  } finally {
    held.proceed();
  }
  const receipt = await first;
  expect(await second).toMatchObject({ error: { code: 'IDEMPOTENCY_CONFLICT' } });
  expect(
    (
      await observer.query(
        'SELECT receipt,description FROM v2.contact_requests WHERE service_id=$1',
        [id],
      )
    ).rows,
  ).toEqual([{ receipt: receipt.receipt, description: input.description }]);
});
