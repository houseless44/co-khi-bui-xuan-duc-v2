import { z } from 'zod';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { DomainError } from './domain';
import {
  contactInputSchema,
  contentDraftSchema,
  idempotencyKeySchema,
  publicContentSchema,
} from './validation';

/** A dedicated, exclusively leased connection. Never inject a pool's query method.
 * Local preparation only: this module does not connect, authenticate or grant SQL rights.
 * Caller must bind a verified admin session and trusted asset allowlist before use.
 */
export interface TransactionClient {
  query<T extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    values?: readonly unknown[],
  ): Promise<{ rows: T[] }>;
}

export async function submitPostgresContact(
  client: TransactionClient,
  input: unknown,
  idempotencyKey: string,
  fingerprint: { fingerprintKey: Uint8Array; fingerprintKeyVersion: string },
): Promise<{ receipt: string; createdAt: string }> {
  const parsed = contactInputSchema.safeParse(input);
  const key = idempotencyKeySchema.safeParse(idempotencyKey);
  if (
    !parsed.success ||
    !key.success ||
    !z.uuid().safeParse(parsed.data.serviceId).success ||
    !Number.isSafeInteger(parsed.data.serviceRevision)
  ) {
    throw new DomainError('VALIDATION_ERROR', 400, 'Invalid contact submission.');
  }
  if (
    fingerprint.fingerprintKey.byteLength < 32 ||
    !/^[A-Za-z0-9_-]{1,80}$/.test(fingerprint.fingerprintKeyVersion)
  ) {
    throw new DomainError(
      'CONFIGURATION_ERROR',
      500,
      'Contact fingerprint configuration is unavailable.',
    );
  }
  const contact = parsed.data;
  const canonical = JSON.stringify([
    'v1',
    contact.name,
    contact.phone,
    contact.serviceId,
    contact.serviceRevision,
    contact.description,
    contact.location,
    contact.timeframe,
  ]);
  const keyDigest = createHash('sha256').update(key.data).digest();
  const payloadFingerprint = createHmac('sha256', fingerprint.fingerprintKey)
    .update(canonical)
    .digest();
  const requestId = randomUUID();
  await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
  try {
    await client.query('SET LOCAL search_path = pg_catalog');
    await client.query("SET LOCAL statement_timeout = '5s'");
    await client.query("SET LOCAL lock_timeout = '2s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '5s'");
    const inserted = await client.query(
      `INSERT INTO v2.contact_idempotency
      (key_digest,payload_fingerprint,canonical_version,fingerprint_key_version,request_id)
      VALUES ($1,$2,'v1',$3,$4) ON CONFLICT (key_digest) DO NOTHING RETURNING request_id`,
      [keyDigest, payloadFingerprint, fingerprint.fingerprintKeyVersion, requestId],
    );
    // A separate READ COMMITTED statement observes a concurrent committed winner.
    const entry = (
      await client.query(
        `SELECT request_id,payload_fingerprint,canonical_version,
      fingerprint_key_version FROM v2.contact_idempotency WHERE key_digest=$1 FOR UPDATE`,
        [keyDigest],
      )
    ).rows[0];
    if (
      !entry ||
      entry.canonical_version !== 'v1' ||
      entry.fingerprint_key_version !== fingerprint.fingerprintKeyVersion
    ) {
      throw new DomainError(
        'REPLAY_UNAVAILABLE',
        409,
        'Stored submission requires compatible replay configuration.',
      );
    }
    const previousFingerprint = Buffer.from(entry.payload_fingerprint as Uint8Array);
    if (
      previousFingerprint.length !== payloadFingerprint.length ||
      !timingSafeEqual(previousFingerprint, payloadFingerprint)
    ) {
      throw new DomainError(
        'IDEMPOTENCY_CONFLICT',
        409,
        'Submission key was already used for different content.',
      );
    }
    if (inserted.rows.length > 0) {
      // Lock identity first. A joined publication read begun before a concurrent
      // publish commits can retain the old revision's statement snapshot after
      // waiting for this lock. The next READ COMMITTED statement sees the locked
      // pointer's committed revision, while SHARE prevents another lifecycle write.
      const identity = (
        await client.query(
          `SELECT current_revision FROM v2.content_items
        WHERE id=$1 AND kind='service' AND visibility='published' AND deleted_at IS NULL
        FOR SHARE`,
          [contact.serviceId],
        )
      ).rows[0];
      const service = identity
        ? (
            await client.query(
              'SELECT * FROM v2.publication_revisions WHERE content_id=$1 AND revision=$2',
              [contact.serviceId, identity.current_revision],
            )
          ).rows[0]
        : undefined;
      if (!service)
        throw new DomainError('SERVICE_UNAVAILABLE', 409, 'Service is currently unavailable.');
      if (Number(service.revision) !== contact.serviceRevision) {
        const current = publicContentSchema.parse({
          id: contact.serviceId,
          kind: 'service',
          revision: Number(service.revision),
          title: service.title,
          slug: service.slug,
          summary: service.summary,
          description: service.description,
          category: service.category,
          image: service.image_asset_id
            ? `/api/media/${service.image_asset_id}`
            : service.image_static_path,
          scope: service.scope,
          sections: service.sections,
          faqs: service.faqs,
          publishedAt: new Date(String(service.published_at)).toISOString(),
        });
        throw new DomainError(
          'SERVICE_CHANGED',
          409,
          'Check the updated service before submitting.',
          undefined,
          current,
        );
      }
      await client.query(
        `INSERT INTO v2.contact_requests
        (id,receipt,name,phone_e164,description,location,timeframe,service_id,service_revision,
        service_title,service_slug,service_summary)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [
          requestId,
          randomUUID(),
          contact.name,
          contact.phone,
          contact.description,
          contact.location,
          contact.timeframe,
          contact.serviceId,
          contact.serviceRevision,
          service.title,
          service.slug,
          service.summary,
        ],
      );
    }
    const receipt = (
      await client.query(
        `SELECT receipt,created_at::text AS created_at
      FROM v2.contact_requests WHERE id=$1`,
        [entry.request_id],
      )
    ).rows[0];
    if (!receipt || typeof receipt.receipt !== 'string') {
      throw new DomainError(
        'REPLAY_UNAVAILABLE',
        409,
        'Submission outcome requires reconciliation.',
      );
    }
    const response = {
      receipt: receipt.receipt,
      createdAt: new Date(String(receipt.created_at)).toISOString(),
    };
    await client.query('COMMIT');
    return response;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      throw new AggregateError(
        [error, rollbackError],
        'Submission outcome requires reconciliation.',
      );
    }
    throw error;
  }
}

const publicationInput = z
  .object({ id: z.uuid(), version: z.number().int().positive().safe() })
  .strict();

const lifecycleInput = publicationInput.extend({ action: z.enum(['hide', 'trash', 'restore']) });

/** Local transaction model only. The trusted caller must authenticate and bind admin
 * authority before entering this boundary; this is not a runtime permission function.
 */
export async function transitionPostgresContent(
  client: TransactionClient,
  input: { id: string; version: number; action: 'hide' | 'trash' | 'restore' },
): Promise<{ id: string; version: number }> {
  const parsed = lifecycleInput.safeParse(input);
  if (!parsed.success)
    throw new DomainError('VALIDATION_ERROR', 400, 'Invalid lifecycle operation.');
  const { id, version, action } = parsed.data;
  await client.query('BEGIN');
  try {
    await client.query('SET LOCAL search_path = pg_catalog');
    await client.query("SET LOCAL statement_timeout = '5s'");
    await client.query("SET LOCAL lock_timeout = '2s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '5s'");
    const row = (
      await client.query('SELECT version,deleted_at FROM v2.content_items WHERE id=$1 FOR UPDATE', [
        id,
      ])
    ).rows[0];
    if (!row) throw new DomainError('CONTENT_UNAVAILABLE', 404, 'Content is not available.');
    if (Number(row.version) !== version)
      throw new DomainError('VERSION_CONFLICT', 409, 'Reload before changing this content.');
    if (!Number.isSafeInteger(version + 1))
      throw new DomainError('COUNTER_LIMIT', 409, 'Content counter requires operator review.');
    if ((row.deleted_at !== null) !== (action === 'restore')) {
      throw new DomainError(
        'INVALID_STATE',
        409,
        'Operation is not valid for the current content state.',
      );
    }
    const updates = {
      hide: "visibility='hidden'",
      trash: 'deleted_at=clock_timestamp()',
      restore: "deleted_at=NULL,visibility='draft',current_revision=NULL",
    } as const;
    // SQL fragment comes only from the closed internal enum, never from user SQL.
    await client.query(
      `UPDATE v2.content_items SET ${updates[action]},version=version+1,updated_at=clock_timestamp() WHERE id=$1`,
      [id],
    );
    await client.query('COMMIT');
    return { id, version: version + 1 };
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      throw new AggregateError(
        [error, rollbackError],
        'Lifecycle outcome requires reconciliation.',
      );
    }
    throw error;
  }
}

export async function publishPostgresContent(
  client: TransactionClient,
  input: { id: string; version: number },
  approvedStaticImages: ReadonlySet<string>,
): Promise<{ id: string; version: number; revision: number }> {
  const parsed = publicationInput.safeParse(input);
  if (!parsed.success)
    throw new DomainError('VALIDATION_ERROR', 400, 'Invalid publication identity or version.');
  await client.query('BEGIN');
  try {
    await client.query('SET LOCAL search_path = pg_catalog');
    await client.query("SET LOCAL statement_timeout = '5s'");
    await client.query("SET LOCAL lock_timeout = '2s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '5s'");
    const { rows } = await client.query(
      `SELECT i.kind,i.version,i.last_revision,i.deleted_at,
      d.title,d.slug,d.summary,d.description,d.category,d.image_asset_id,d.image_static_path,
      d.scope,d.sections,d.faqs FROM v2.content_items i
      JOIN v2.content_drafts d ON d.content_id=i.id WHERE i.id=$1 FOR UPDATE OF i`,
      [parsed.data.id],
    );
    const row = rows[0];
    if (!row || row.deleted_at !== null) {
      throw new DomainError('CONTENT_UNAVAILABLE', 404, 'Content is not available.');
    }
    const version = Number(row.version);
    const revision = Number(row.last_revision) + 1;
    if (!Number.isSafeInteger(version + 1) || !Number.isSafeInteger(revision) || revision < 1) {
      throw new DomainError('COUNTER_LIMIT', 409, 'Publication counter requires operator review.');
    }
    if (version !== parsed.data.version) {
      throw new DomainError('VERSION_CONFLICT', 409, 'Reload before publishing this content.');
    }
    let image: string;
    if (typeof row.image_asset_id === 'string') {
      const asset = await client.query('SELECT state FROM v2.media_assets WHERE id=$1 FOR SHARE', [
        row.image_asset_id,
      ]);
      if (asset.rows[0]?.state !== 'ready') {
        throw new DomainError('MEDIA_UNAVAILABLE', 409, 'Publication media is not ready.');
      }
      image = `/api/media/${row.image_asset_id}`;
    } else if (
      typeof row.image_static_path === 'string' &&
      approvedStaticImages.has(row.image_static_path)
    ) {
      image = row.image_static_path;
    } else {
      throw new DomainError('MEDIA_UNAVAILABLE', 409, 'Publication media is not approved.');
    }
    const draft = contentDraftSchema.safeParse({
      title: row.title,
      slug: row.slug,
      summary: row.summary,
      description: row.description,
      category: row.category,
      image,
      scope: row.scope,
      sections: row.sections,
      faqs: row.faqs,
    });
    if (!draft.success)
      throw new DomainError(
        'INVALID_DRAFT',
        409,
        'Stored draft must be corrected before publishing.',
      );
    // Write the canonical validated values; clients cannot supply a revision or publication payload.
    const value = draft.data;
    await client.query(
      `INSERT INTO v2.publication_revisions
      (content_id,revision,kind,title,slug,summary,description,category,image_asset_id,image_static_path,scope,sections,faqs)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb)`,
      [
        parsed.data.id,
        revision,
        row.kind,
        value.title,
        value.slug,
        value.summary,
        value.description,
        value.category,
        row.image_asset_id,
        row.image_static_path,
        value.scope,
        JSON.stringify(value.sections),
        JSON.stringify(value.faqs),
      ],
    );
    await client.query(
      `UPDATE v2.content_items SET visibility='published',current_revision=$2,
      last_revision=$2,version=version+1,updated_at=clock_timestamp() WHERE id=$1`,
      [parsed.data.id, revision],
    );
    await client.query('COMMIT');
    return { id: parsed.data.id, version: version + 1, revision };
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      throw new AggregateError(
        [error, rollbackError],
        'Transaction outcome requires reconciliation.',
      );
    }
    // A connection failure during COMMIT may be ambiguous; callers must reconcile, never blindly retry.
    throw error;
  }
}
