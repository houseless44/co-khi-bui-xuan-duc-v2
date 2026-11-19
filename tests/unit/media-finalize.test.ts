import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { normalizeImage } from '../../src/lib/media';
import type { TransactionClient } from '../../src/lib/postgres-transactions';
import {
  finalizePostgresMedia,
  isPostgresMediaPublic,
  verifyMediaUpload,
} from '../../src/lib/media-finalize';

describe('verified upload receipt and transactional ready CAS on local SQL', () => {
  let db: PGlite;
  let client: TransactionClient;
  let source: Buffer;
  let normalized: Uint8Array;
  const adminId = randomUUID();
  beforeAll(async () => {
    db = new PGlite();
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
    await db.exec(
      (await readFile('supabase/drafts/v2-isolated-schema.sql', 'utf8')).replace(
        /ROLLBACK;\s*$/,
        'COMMIT;',
      ),
    );
    await db.query(
      "INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES ($1,'test','test-subject',true)",
      [adminId],
    );
    client = { query: (sql, values) => db.query(sql, values ? [...values] : undefined) };
    source = await sharp({ create: { width: 8, height: 6, channels: 3, background: '#123456' } })
      .png()
      .toBuffer();
    normalized = (await normalizeImage(source, 'image/png')).bytes;
  }, 30_000);
  afterAll(async () => {
    await db?.close();
  });

  async function pending() {
    const id = randomUUID();
    await db.query(
      `INSERT INTO v2.media_assets(id,created_by_admin_id,bucket_name,object_key,source_mime,upload_expires_at)
      VALUES ($1,$2,'v2-media',$3,'image/png',clock_timestamp()+interval '1 hour')`,
      [id, adminId, `v2/${id}.webp`],
    );
    return id;
  }

  function verified(id: string, bytes = normalized) {
    return verifyMediaUpload(
      { id, bucket: 'v2-media', version: 1, sourceBytes: source, sourceMime: 'image/png' },
      async (object) => ({
        ...object,
        response: new Response(new Uint8Array(bytes), {
          headers: { 'Content-Type': 'image/webp' },
        }),
      }),
    );
  }

  const authorize = async (tx: TransactionClient) => {
    const result = await tx.query(
      'SELECT id FROM v2.designated_admin WHERE id=$1 AND active FOR SHARE',
      [adminId],
    );
    if (!result.rows.length) throw new Error('inactive');
    return { adminId };
  };

  it('verifies actual stored bytes before transaction then finalizes metadata and version atomically', async () => {
    const id = await pending();
    const receipt = await verified(id);
    expect(Object.isFrozen(receipt)).toBe(true);
    const auth = vi.fn(authorize);
    expect(await finalizePostgresMedia(client, receipt, auth)).toEqual({ id, version: 2 });
    expect(auth).toHaveBeenCalledTimes(2);
    const row = (
      await db.query(
        'SELECT state,version,source_bytes,normalized_bytes,normalized_width,normalized_height,octet_length(normalized_sha256) AS digest FROM v2.media_assets WHERE id=$1',
        [id],
      )
    ).rows[0];
    expect(row).toEqual({
      state: 'ready',
      version: 2,
      source_bytes: source.length,
      normalized_bytes: normalized.length,
      normalized_width: 8,
      normalized_height: 6,
      digest: 32,
    });
    await expect(finalizePostgresMedia(client, receipt, auth)).rejects.toMatchObject({
      code: 'MEDIA_CONFLICT',
    });
  });

  it('retains verified receipt provenance across server route module instances', async () => {
    const id = await pending();
    const receipt = await verified(id);
    vi.resetModules();
    const otherRoute = await import('../../src/lib/media-finalize');
    expect(otherRoute.finalizePostgresMedia).not.toBe(finalizePostgresMedia);
    await expect(otherRoute.finalizePostgresMedia(client, receipt, authorize)).resolves.toEqual({
      id,
      version: 2,
    });
    await expect(
      otherRoute.finalizePostgresMedia(client, { ...receipt }, authorize),
    ).rejects.toMatchObject({ code: 'MEDIA_VERIFICATION_FAILED' });
    const query = vi.fn().mockResolvedValue({ rows: [{ value: { id, version: 2 } }] });
    await expect(
      otherRoute.finalizeMediaOperation({ query }, receipt, Buffer.alloc(32), Buffer.alloc(32)),
    ).resolves.toEqual({ id, version: 2 });
    expect(query).toHaveBeenCalledWith(
      'SELECT v2.finalize_media($1,$2,$3::jsonb) AS value',
      expect.any(Array),
    );
    query.mockClear();
    await expect(
      otherRoute.finalizeMediaOperation(
        { query },
        { ...receipt },
        Buffer.alloc(32),
        Buffer.alloc(32),
      ),
    ).rejects.toMatchObject({ code: 'MEDIA_VERIFICATION_FAILED' });
    expect(query).not.toHaveBeenCalled();
  });

  it('rejects modified bytes or identity before any DB mutation', async () => {
    const id = await pending();
    const modified = Uint8Array.from(normalized);
    modified[modified.length - 1] ^= 1;
    await expect(verified(id, modified)).rejects.toMatchObject({
      code: 'MEDIA_VERIFICATION_FAILED',
    });
    await expect(
      verifyMediaUpload(
        { id, bucket: 'v2-media', version: 1, sourceBytes: source, sourceMime: 'image/png' },
        async (object) => ({
          ...object,
          objectKey: 'v2/other.webp',
          response: new Response(new Uint8Array(normalized), {
            headers: { 'Content-Type': 'image/webp' },
          }),
        }),
      ),
    ).rejects.toMatchObject({ code: 'MEDIA_VERIFICATION_FAILED' });
    expect(
      (await db.query('SELECT state,version FROM v2.media_assets WHERE id=$1', [id])).rows[0],
    ).toEqual({ state: 'initiated', version: 1 });
  });

  it('rejects a forged/cloned receipt before opening a transaction', async () => {
    const query = vi.fn();
    const id = await pending();
    const receipt = await verified(id);
    await expect(finalizePostgresMedia({ query }, { ...receipt }, authorize)).rejects.toMatchObject(
      { code: 'MEDIA_VERIFICATION_FAILED' },
    );
    expect(query).not.toHaveBeenCalled();
  });

  it('snapshots caller-owned metadata before asynchronous provider work', async () => {
    const id = await pending();
    const input = {
      id,
      bucket: 'v2-media',
      version: 1,
      sourceBytes: Uint8Array.from(source),
      sourceMime: 'image/png',
    };
    const receipt = await verifyMediaUpload(input, async (object) => {
      input.version = 999;
      input.sourceMime = 'image/jpeg';
      input.sourceBytes.fill(0);
      return {
        ...object,
        response: new Response(new Uint8Array(normalized), {
          headers: { 'Content-Type': 'image/webp' },
        }),
      };
    });
    expect(await finalizePostgresMedia(client, receipt, authorize)).toEqual({ id, version: 2 });
    expect(
      (await db.query('SELECT source_mime FROM v2.media_assets WHERE id=$1', [id])).rows[0],
    ).toEqual({ source_mime: 'image/png' });
  });

  it('reauthorizes inside the transaction and rolls back when the session expires', async () => {
    const id = await pending();
    const receipt = await verified(id);
    const auth = vi.fn(authorize).mockRejectedValueOnce(new Error('expired'));
    await expect(finalizePostgresMedia(client, receipt, auth)).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
    const second = vi
      .fn(authorize)
      .mockResolvedValueOnce({ adminId })
      .mockRejectedValueOnce(new Error('expired during finalize'));
    await expect(finalizePostgresMedia(client, receipt, second)).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
    expect(
      (await db.query('SELECT state,version FROM v2.media_assets WHERE id=$1', [id])).rows[0],
    ).toEqual({ state: 'initiated', version: 1 });
  });

  it('fails closed for stale versions, wrong owner and expired upload reservations', async () => {
    for (const mode of ['version', 'owner', 'expiry']) {
      const id = await pending();
      const receipt = await verified(id);
      if (mode === 'version')
        await db.query('UPDATE v2.media_assets SET version=2 WHERE id=$1', [id]);
      if (mode === 'expiry')
        await db.query(
          "UPDATE v2.media_assets SET created_at=clock_timestamp()-interval '2 hours',upload_expires_at=clock_timestamp()-interval '1 hour' WHERE id=$1",
          [id],
        );
      const auth = mode === 'owner' ? async () => ({ adminId: randomUUID() }) : authorize;
      await expect(finalizePostgresMedia(client, receipt, auth)).rejects.toMatchObject({
        code: 'MEDIA_CONFLICT',
      });
      expect(
        (await db.query('SELECT state FROM v2.media_assets WHERE id=$1', [id])).rows[0],
      ).toEqual({ state: 'initiated' });
    }
  });

  it('treats lost COMMIT response as uncertain without retrying or deleting the uploaded object', async () => {
    const id = await pending();
    const receipt = await verified(id);
    let commits = 0;
    const uncertain: TransactionClient = {
      query: async <T extends Record<string, unknown>>(
        sql: string,
        values?: readonly unknown[],
      ) => {
        const result = await client.query<T>(sql, values);
        if (sql === 'COMMIT') {
          commits++;
          throw new Error('connection lost after commit');
        }
        return result;
      },
    };
    await expect(finalizePostgresMedia(uncertain, receipt, authorize)).rejects.toMatchObject({
      code: 'MEDIA_OUTCOME_UNKNOWN',
    });
    expect(commits).toBe(1);
    expect((await db.query('SELECT state FROM v2.media_assets WHERE id=$1', [id])).rows[0]).toEqual(
      { state: 'ready' },
    );
  });

  it('rolls back a ready update when a later pre-commit SQL step fails', async () => {
    const id = await pending();
    const receipt = await verified(id);
    const failing: TransactionClient = {
      query: async <T extends Record<string, unknown>>(
        sql: string,
        values?: readonly unknown[],
      ) => {
        const result = await client.query<T>(sql, values);
        if (sql.startsWith('UPDATE v2.media_assets')) throw new Error('private database details');
        return result;
      },
    };
    await expect(finalizePostgresMedia(failing, receipt, authorize)).rejects.toMatchObject({
      code: 'MEDIA_FINALIZE_FAILED',
    });
    expect(
      (
        await db.query('SELECT state,version,normalized_sha256 FROM v2.media_assets WHERE id=$1', [
          id,
        ])
      ).rows[0],
    ).toEqual({ state: 'initiated', version: 1, normalized_sha256: null });
  });

  it('requires a ready image referenced by the current published non-trashed content', async () => {
    const id = await pending();
    const content = randomUUID();
    expect(await isPostgresMediaPublic(client, id)).toBe(false);
    await finalizePostgresMedia(client, await verified(id), authorize);
    await db.query("INSERT INTO v2.content_items(id,kind) VALUES ($1,'service')", [content]);
    await db.query('INSERT INTO v2.content_slug_claims VALUES ($1,$2)', [
      `media-${content}`,
      content,
    ]);
    await db.query(
      `INSERT INTO v2.publication_revisions(content_id,revision,kind,title,slug,summary,description,category,image_asset_id)
      VALUES ($1,1,'service','Service',$2,'Summary','Description','Welding',$3)`,
      [content, `media-${content}`, id],
    );
    await db.query(
      "UPDATE v2.content_items SET visibility='published',current_revision=1,last_revision=1 WHERE id=$1",
      [content],
    );
    expect(await isPostgresMediaPublic(client, id)).toBe(true);
    await db.query("UPDATE v2.content_items SET visibility='hidden' WHERE id=$1", [content]);
    expect(await isPostgresMediaPublic(client, id)).toBe(false);
    await db.query(
      "UPDATE v2.content_items SET visibility='published',deleted_at=clock_timestamp() WHERE id=$1",
      [content],
    );
    expect(await isPostgresMediaPublic(client, id)).toBe(false);
  });
});
