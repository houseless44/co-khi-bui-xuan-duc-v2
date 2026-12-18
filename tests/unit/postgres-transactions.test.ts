import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  publishPostgresContent,
  submitPostgresContact,
  transitionPostgresContent,
  type TransactionClient,
} from '../../src/lib/postgres-transactions';

describe('local PostgreSQL publication transaction', () => {
  let db: PGlite;
  let client: TransactionClient;
  const images = new Set(['/images/workshop.jpg']);
  beforeAll(async () => {
    db = new PGlite();
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
    const ddl = await readFile('supabase/drafts/v2-isolated-schema.sql', 'utf8');
    await db.exec(ddl.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
    client = { query: (sql, values) => db.query(sql, values ? [...values] : undefined) };
  }, 30_000);
  afterAll(async () => {
    await db?.close();
  });

  async function draft() {
    const id = randomUUID();
    await db.query("INSERT INTO v2.content_items(id,kind) VALUES ($1,'service')", [id]);
    await db.query('INSERT INTO v2.content_slug_claims VALUES ($1,$2)', [`s-${id}`, id]);
    await db.query(
      `INSERT INTO v2.content_drafts
      (content_id,title,slug,summary,description,category,image_static_path,sections,faqs)
      VALUES ($1,'Hàn sắt',$2,'Tư vấn','Công việc cơ khí','Hàn','/images/workshop.jpg',
      '[{"heading":"Phạm vi","body":"Khảo sát trước."}]',
      '[{"question":"Báo giá?","answer":"Liên hệ trực tiếp."}]')`,
      [id, `s-${id}`],
    );
    return id;
  }

  it('hides, trashes and restores as Draft without deleting revisions or slug claims', async () => {
    const id = await draft();
    await publishPostgresContent(client, { id, version: 1 }, images);
    await transitionPostgresContent(client, { id, version: 2, action: 'hide' });
    expect(
      (await db.query('SELECT visibility,current_revision FROM v2.content_items WHERE id=$1', [id]))
        .rows,
    ).toEqual([{ visibility: 'hidden', current_revision: 1 }]);
    await transitionPostgresContent(client, { id, version: 3, action: 'trash' });
    await expect(
      transitionPostgresContent(client, { id, version: 4, action: 'hide' }),
    ).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(await transitionPostgresContent(client, { id, version: 4, action: 'restore' })).toEqual({
      id,
      version: 5,
    });
    expect(
      (
        await db.query(
          'SELECT visibility,current_revision,last_revision,deleted_at FROM v2.content_items WHERE id=$1',
          [id],
        )
      ).rows,
    ).toEqual([
      { visibility: 'draft', current_revision: null, last_revision: 1, deleted_at: null },
    ]);
    expect(
      (await db.query('SELECT revision FROM v2.publication_revisions WHERE content_id=$1', [id]))
        .rows,
    ).toHaveLength(1);
    expect(
      (await db.query('SELECT slug FROM v2.content_slug_claims WHERE content_id=$1', [id])).rows,
    ).toHaveLength(1);
    expect(await publishPostgresContent(client, { id, version: 5 }, images)).toEqual({
      id,
      version: 6,
      revision: 2,
    });
  });

  it('rejects stale lifecycle writes, unknown records and restore outside trash', async () => {
    const id = await draft();
    await expect(
      transitionPostgresContent(client, { id, version: 2, action: 'trash' }),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
    await expect(
      transitionPostgresContent(client, { id, version: 1, action: 'restore' }),
    ).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(
      transitionPostgresContent(client, { id: randomUUID(), version: 1, action: 'trash' }),
    ).rejects.toMatchObject({ code: 'CONTENT_UNAVAILABLE' });
    expect(
      (await db.query('SELECT version,deleted_at FROM v2.content_items WHERE id=$1', [id])).rows,
    ).toEqual([{ version: 1, deleted_at: null }]);
  });

  it('rolls lifecycle mutation back when a later step fails', async () => {
    const id = await draft();
    const failing: TransactionClient = {
      async query<T extends Record<string, unknown>>(sql: string, values?: readonly unknown[]) {
        const result = await client.query<T>(sql, values);
        if (sql.startsWith('UPDATE v2.content_items'))
          throw new Error('injected lifecycle failure');
        return result;
      },
    };
    await expect(
      transitionPostgresContent(failing, { id, version: 1, action: 'trash' }),
    ).rejects.toThrow('injected lifecycle failure');
    expect(
      (await db.query('SELECT version,deleted_at FROM v2.content_items WHERE id=$1', [id])).rows,
    ).toEqual([{ version: 1, deleted_at: null }]);
  });

  it('publishes the stored draft and retains publication when draft changes', async () => {
    const id = await draft();
    expect(await publishPostgresContent(client, { id, version: 1 }, images)).toEqual({
      id,
      version: 2,
      revision: 1,
    });
    await db.query("UPDATE v2.content_drafts SET title='Chưa công bố' WHERE content_id=$1", [id]);
    const result = await db.query(
      'SELECT title,sections,faqs FROM v2.publication_revisions WHERE content_id=$1',
      [id],
    );
    expect(result.rows).toEqual([
      {
        title: 'Hàn sắt',
        sections: [{ heading: 'Phạm vi', body: 'Khảo sát trước.' }],
        faqs: [{ question: 'Báo giá?', answer: 'Liên hệ trực tiếp.' }],
      },
    ]);
    await expect(publishPostgresContent(client, { id, version: 1 }, images)).rejects.toMatchObject({
      code: 'VERSION_CONFLICT',
      status: 409,
    });
    expect(await publishPostgresContent(client, { id, version: 2 }, images)).toEqual({
      id,
      version: 3,
      revision: 2,
    });
  });

  it('rolls back the inserted revision when a later database step fails', async () => {
    const id = await draft();
    const failingClient: TransactionClient = {
      async query(sql, values) {
        if (sql.startsWith('UPDATE v2.content_items')) throw new Error('injected step failure');
        return client.query(sql, values);
      },
    };
    await expect(publishPostgresContent(failingClient, { id, version: 1 }, images)).rejects.toThrow(
      'injected step failure',
    );
    expect(
      (await db.query('SELECT * FROM v2.publication_revisions WHERE content_id=$1', [id])).rows,
    ).toEqual([]);
    expect(
      (
        await db.query(
          'SELECT visibility,current_revision,last_revision,version FROM v2.content_items WHERE id=$1',
          [id],
        )
      ).rows,
    ).toEqual([{ visibility: 'draft', current_revision: null, last_revision: 0, version: 1 }]);
  });

  it('rejects trashed or unknown records and static images outside the trusted allowlist', async () => {
    const id = await draft();
    await expect(
      publishPostgresContent(client, { id, version: 1 }, new Set()),
    ).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE', status: 409 });
    await db.query('UPDATE v2.content_items SET deleted_at=CURRENT_TIMESTAMP WHERE id=$1', [id]);
    await expect(publishPostgresContent(client, { id, version: 1 }, images)).rejects.toMatchObject({
      code: 'CONTENT_UNAVAILABLE',
      status: 404,
    });
    await expect(
      publishPostgresContent(client, { id: randomUUID(), version: 1 }, images),
    ).rejects.toMatchObject({ code: 'CONTENT_UNAVAILABLE', status: 404 });
  });

  it('requires uploaded media metadata to be ready before publication', async () => {
    const id = await draft();
    const admin = randomUUID();
    const asset = randomUUID();
    await db.query(
      `INSERT INTO v2.designated_admin(id,provider,provider_subject)
      VALUES ($1,'test-only','synthetic-admin')`,
      [admin],
    );
    await db.query(
      `INSERT INTO v2.media_assets
      (id,created_by_admin_id,bucket_name,object_key,source_mime,upload_expires_at)
      VALUES ($1,$2,'synthetic-private',$3,'image/png',CURRENT_TIMESTAMP+interval '1 hour')`,
      [asset, admin, `v2/${asset}.webp`],
    );
    await db.query(
      'UPDATE v2.content_drafts SET image_asset_id=$1,image_static_path=NULL WHERE content_id=$2',
      [asset, id],
    );
    await expect(publishPostgresContent(client, { id, version: 1 }, images)).rejects.toMatchObject({
      code: 'MEDIA_UNAVAILABLE',
      status: 409,
    });
    // Synthetic metadata tests the DB gate only; no Storage upload/decoding is asserted.
    await db.query(
      `UPDATE v2.media_assets SET state='ready',source_bytes=100,source_width=10,
      source_height=10,normalized_bytes=80,normalized_width=10,normalized_height=10,
      normalized_sha256=decode(repeat('ab',32),'hex'),validated_at=CURRENT_TIMESTAMP WHERE id=$1`,
      [asset],
    );
    expect(await publishPostgresContent(client, { id, version: 1 }, images)).toEqual({
      id,
      version: 2,
      revision: 1,
    });
  });

  const fingerprint = {
    fingerprintKey: new Uint8Array(32).fill(7),
    fingerprintKeyVersion: 'test-v1',
  };
  const contactFor = (serviceId: string) => ({
    name: 'Người thử',
    phone: '0912345678',
    serviceId,
    serviceRevision: 1,
    description: 'Cần tư vấn cửa sắt',
    location: '',
    timeframe: '',
  });

  it('commits one immutable snapshot and replays only receipt after service is hidden', async () => {
    const id = await draft();
    await publishPostgresContent(client, { id, version: 1 }, images);
    const input = contactFor(id);
    const receipt = await submitPostgresContact(
      client,
      input,
      'synthetic-contact-key-1',
      fingerprint,
    );
    expect(Object.keys(receipt).sort()).toEqual(['createdAt', 'receipt']);
    await transitionPostgresContent(client, { id, version: 2, action: 'hide' });
    await transitionPostgresContent(client, { id, version: 3, action: 'trash' });
    await transitionPostgresContent(client, { id, version: 4, action: 'restore' });
    expect(
      await submitPostgresContact(
        client,
        { ...input, phone: '+84912345678' },
        'synthetic-contact-key-1',
        fingerprint,
      ),
    ).toEqual(receipt);
    await expect(
      submitPostgresContact(
        client,
        { ...input, description: 'Nội dung khác' },
        'synthetic-contact-key-1',
        fingerprint,
      ),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY_CONFLICT', status: 409 });
    await expect(
      submitPostgresContact(client, input, 'synthetic-contact-key-1', {
        ...fingerprint,
        fingerprintKeyVersion: 'test-v2',
      }),
    ).rejects.toMatchObject({ code: 'REPLAY_UNAVAILABLE', status: 409 });
    expect(
      (
        await db.query(
          'SELECT service_title,service_revision,phone_e164 FROM v2.contact_requests WHERE service_id=$1',
          [id],
        )
      ).rows,
    ).toEqual([{ service_title: 'Hàn sắt', service_revision: 1, phone_e164: '+84912345678' }]);
  });

  it('rejects changed revision and rolls back the tentative idempotency claim', async () => {
    const id = await draft();
    await publishPostgresContent(client, { id, version: 1 }, images);
    await publishPostgresContent(client, { id, version: 2 }, images);
    await expect(
      submitPostgresContact(client, contactFor(id), 'synthetic-contact-key-2', fingerprint),
    ).rejects.toMatchObject({ code: 'SERVICE_CHANGED', status: 409, service: { id, revision: 2 } });
    const accepted = await submitPostgresContact(
      client,
      { ...contactFor(id), serviceRevision: 2 },
      'synthetic-contact-key-2',
      fingerprint,
    );
    expect(accepted.receipt).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('rolls back key and request together if contact insertion fails', async () => {
    const id = await draft();
    await publishPostgresContent(client, { id, version: 1 }, images);
    const failingClient: TransactionClient = {
      async query(sql, values) {
        if (sql.startsWith('INSERT INTO v2.contact_requests'))
          throw new Error('synthetic insert failure');
        return client.query(sql, values);
      },
    };
    await expect(
      submitPostgresContact(failingClient, contactFor(id), 'synthetic-contact-key-3', fingerprint),
    ).rejects.toThrow('synthetic insert failure');
    expect(
      (await db.query('SELECT id FROM v2.contact_requests WHERE service_id=$1', [id])).rows,
    ).toEqual([]);
    expect(
      (await submitPostgresContact(client, contactFor(id), 'synthetic-contact-key-3', fingerprint))
        .receipt,
    ).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('rejects unavailable services without reserving a submission key', async () => {
    const id = await draft();
    await expect(
      submitPostgresContact(client, contactFor(id), 'synthetic-contact-key-4', fingerprint),
    ).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE', status: 409 });
    await publishPostgresContent(client, { id, version: 1 }, images);
    expect(
      (await submitPostgresContact(client, contactFor(id), 'synthetic-contact-key-4', fingerprint))
        .receipt,
    ).toMatch(/^[0-9a-f-]{36}$/);
  });
});
