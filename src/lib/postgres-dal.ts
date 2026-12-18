import 'server-only';
import { createHash, createHmac } from 'node:crypto';
import { z } from 'zod';
import { DomainError } from './domain';
import { AppError } from './errors';
import { withRuntimeConnection, type RuntimePool } from './postgres-runtime';
import { finalizeMediaOperation, type VerifiedMediaUpload } from './media-finalize';
import {
  contactInputSchema,
  contentDraftSchema,
  contentKindSchema,
  contentRecordSchema,
  publicContentSchema,
  requestStatusSchema,
  idempotencyKeySchema,
} from './validation';

type Authority = { pool: RuntimePool; role: string };
type AdminMutation = { token: string; csrfToken: string };
const uuid = z.uuid();
const versionSchema = z.number().int().positive().safe();
const pageSchema = z.object({
  limit: z.number().int().min(1).max(100),
  offset: z.number().int().min(0).max(100000),
});
const receiptSchema = z.object({ receipt: uuid, createdAt: z.iso.datetime() }).strict();
const requestSchema = contactInputSchema
  .extend({
    id: uuid,
    receipt: uuid,
    status: requestStatusSchema,
    version: versionSchema,
    createdAt: z.iso.datetime(),
    serviceSnapshot: z
      .object({
        id: uuid,
        title: z.string().min(1).max(120),
        slug: z.string().min(1).max(120),
        revision: versionSchema,
        summary: z.string().min(1).max(280),
      })
      .strict(),
  })
  .strict();
function input<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new DomainError('VALIDATION_ERROR', 422, 'Kiểm tra lại dữ liệu.');
  return parsed.data;
}
function digest(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token))
    throw new AppError('UNAUTHENTICATED', 401, 'Phiên không hợp lệ.');
  return createHash('sha256').update(token).digest();
}
function businessError(error: unknown): never {
  const value = error as { code?: unknown; message?: unknown; detail?: unknown };
  if (value?.code === '28000') throw new AppError('UNAUTHENTICATED', 401, 'Phiên không hợp lệ.');
  const messages: Record<string, { state: string; status: number }> = {
    VERSION_CONFLICT: { state: '40001', status: 409 },
    SLUG_CONFLICT: { state: '23505', status: 409 },
    IDEMPOTENCY_CONFLICT: { state: '23505', status: 409 },
    SERVICE_UNAVAILABLE: { state: '55000', status: 409 },
    REPLAY_UNAVAILABLE: { state: '55000', status: 409 },
    MEDIA_UNAVAILABLE: { state: '55000', status: 409 },
    CONTENT_UNAVAILABLE: { state: 'P0002', status: 404 },
    CONTACT_UNAVAILABLE: { state: 'P0002', status: 404 },
    INVALID_ACTION: { state: '55000', status: 409 },
  };
  if (typeof value?.message === 'string' && Object.hasOwn(messages, value.message)) {
    const known = messages[value.message];
    if (value.code === known.state)
      throw new DomainError(
        value.message,
        known.status,
        'Dữ liệu đã thay đổi hoặc thao tác chưa hợp lệ. Vui lòng kiểm tra lại.',
      );
  }
  if (
    value?.code === '55000' &&
    value.message === 'SERVICE_CHANGED' &&
    typeof value.detail === 'string'
  ) {
    try {
      const service = publicContentSchema.parse(JSON.parse(value.detail));
      throw new DomainError(
        'SERVICE_CHANGED',
        409,
        'Dịch vụ đã cập nhật. Vui lòng kiểm tra lại.',
        undefined,
        service,
      );
    } catch (parsedError) {
      if (parsedError instanceof DomainError) throw parsedError;
    }
  }
  // Raw errors (including uncertain COMMIT) never trigger a retry or memory fallback.
  throw new AppError('DATABASE_UNAVAILABLE', 503, 'Kết nối dữ liệu chưa khả dụng.');
}

/** Injectable server DAL. Not automatically selected by environment or startup;
 * target/TLS/pool setup, live approval and exact operation grants are separate gates.
 * Runtime credentials receive EXECUTE only, never direct business-table CRUD.
 */
export class PostgresDal {
  private readonly fingerprintKey: Buffer;
  constructor(
    private readonly authorities: { admin: Authority; public: Authority },
    private readonly fingerprint: { fingerprintKey: Uint8Array; fingerprintKeyVersion: string },
  ) {
    if (
      fingerprint.fingerprintKey.byteLength < 32 ||
      !/^[A-Za-z0-9_-]{1,80}$/.test(fingerprint.fingerprintKeyVersion)
    )
      throw new AppError('DATABASE_UNAVAILABLE', 503, 'Cấu hình dữ liệu chưa khả dụng.');
    this.fingerprintKey = Buffer.from(fingerprint.fingerprintKey);
  }
  private async call<T>(
    authority: Authority,
    sql: string,
    values: readonly unknown[],
    schema: z.ZodType<T>,
  ): Promise<T> {
    return withRuntimeConnection(
      authority.pool,
      {
        role: authority.role,
        ownerRole: 'v2_schema_owner',
        additionalForbiddenRoles: ['v2_operation_owner'],
      },
      async (client) => {
        try {
          const result = await client.query(sql, values);
          if (result.rows.length !== 1) throw new Error('Invalid operation response');
          return schema.parse(result.rows[0].result);
        } catch (error) {
          return businessError(error);
        }
      },
    );
  }
  async createContent(context: AdminMutation, kind: unknown, draft: unknown) {
    const value = input(contentDraftSchema, draft);
    const type = input(contentKindSchema, kind);
    return this.call(
      this.authorities.admin,
      'SELECT v2.create_content($1,$2,$3,$4::jsonb) AS result',
      [digest(context.token), digest(context.csrfToken), type, JSON.stringify(value)],
      contentRecordSchema,
    );
  }
  async saveContent(context: AdminMutation, id: string, version: number, draft: unknown) {
    const value = input(contentDraftSchema, draft);
    return this.call(
      this.authorities.admin,
      'SELECT v2.save_content($1,$2,$3,$4,$5::jsonb) AS result',
      [
        digest(context.token),
        digest(context.csrfToken),
        input(uuid, id),
        input(versionSchema, version),
        JSON.stringify(value),
      ],
      contentRecordSchema,
    );
  }
  async getContent(token: string, id: string) {
    return this.call(
      this.authorities.admin,
      'SELECT v2.admin_content($1,$2) AS result',
      [digest(token), input(uuid, id)],
      contentRecordSchema,
    );
  }
  async listContent(token: string, kind: unknown, trash = false, limit = 50, offset = 0) {
    const page = input(pageSchema, { limit, offset });
    return this.call(
      this.authorities.admin,
      'SELECT v2.list_contents($1,$2,$3,$4,$5) AS result',
      [
        digest(token),
        input(contentKindSchema, kind),
        input(z.boolean(), trash),
        page.limit,
        page.offset,
      ],
      z
        .object({
          items: z.array(contentRecordSchema).max(100),
          total: z.number().int().nonnegative().safe(),
        })
        .strict(),
    );
  }
  async publishContent(context: AdminMutation, id: string, version: number) {
    return this.call(
      this.authorities.admin,
      'SELECT v2.publish_content($1,$2,$3,$4) AS result',
      [
        digest(context.token),
        digest(context.csrfToken),
        input(uuid, id),
        input(versionSchema, version),
      ],
      contentRecordSchema,
    );
  }
  async transitionContent(
    context: AdminMutation,
    id: string,
    version: number,
    action: 'hide' | 'trash' | 'restore',
  ) {
    return this.call(
      this.authorities.admin,
      'SELECT v2.transition_content($1,$2,$3,$4,$5) AS result',
      [
        digest(context.token),
        digest(context.csrfToken),
        input(uuid, id),
        input(versionSchema, version),
        input(z.enum(['hide', 'trash', 'restore']), action),
      ],
      contentRecordSchema,
    );
  }
  async listContacts(token: string, status?: unknown, limit = 50, offset = 0) {
    const page = input(pageSchema, { limit, offset });
    return this.call(
      this.authorities.admin,
      'SELECT v2.list_contacts($1,$2,$3,$4) AS result',
      [
        digest(token),
        status === undefined ? null : input(requestStatusSchema, status),
        page.limit,
        page.offset,
      ],
      z
        .object({
          items: z.array(requestSchema).max(100),
          total: z.number().int().nonnegative().safe(),
        })
        .strict(),
    );
  }
  async getContact(token: string, id: string) {
    return this.call(
      this.authorities.admin,
      'SELECT v2.contact_detail($1,$2) AS result',
      [digest(token), input(uuid, id)],
      requestSchema,
    );
  }
  async updateContact(context: AdminMutation, id: string, version: number, status: unknown) {
    return this.call(
      this.authorities.admin,
      'SELECT v2.update_contact_status($1,$2,$3,$4,$5) AS result',
      [
        digest(context.token),
        digest(context.csrfToken),
        input(uuid, id),
        input(versionSchema, version),
        input(requestStatusSchema, status),
      ],
      requestSchema,
    );
  }
  async publicContent(kind: unknown) {
    const type = input(contentKindSchema, kind);
    const authority = this.authorities.public;
    return withRuntimeConnection(
      authority.pool,
      {
        role: authority.role,
        ownerRole: 'v2_schema_owner',
        additionalForbiddenRoles: ['v2_operation_owner'],
      },
      async (client) => {
        try {
          return (
            await client.query('SELECT v2.read_public_content($1) AS result', [type])
          ).rows.map((row) => publicContentSchema.parse(row.result));
        } catch (error) {
          return businessError(error);
        }
      },
    );
  }
  async submitContact(value: unknown, key: unknown) {
    const contact = input(contactInputSchema, value);
    input(uuid, contact.serviceId);
    input(versionSchema, contact.serviceRevision);
    const validKey = input(idempotencyKeySchema, key);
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
    return this.call(
      this.authorities.public,
      'SELECT v2.submit_contact($1::jsonb,$2,$3,$4) AS result',
      [
        JSON.stringify(contact),
        createHash('sha256').update(validKey).digest(),
        createHmac('sha256', this.fingerprintKey).update(canonical).digest(),
        this.fingerprint.fingerprintKeyVersion,
      ],
      receiptSchema,
    );
  }

  async initMedia(context: AdminMutation, sourceMime: unknown) {
    return this.call(this.authorities.admin,'SELECT v2.init_media($1,$2,$3) AS result',
      [digest(context.token),digest(context.csrfToken),input(z.enum(['image/jpeg','image/png','image/webp']),sourceMime)],
      z.object({id:uuid,bucket:z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/),objectKey:z.string().regex(/^v2\/[a-f0-9-]{36}\.webp$/),version:z.literal(1),uploadExpiresAt:z.iso.datetime()}).strict().refine(value=>value.objectKey===`v2/${value.id}.webp`));
  }

  async finalizeMedia(context: AdminMutation, receipt: VerifiedMediaUpload) {
    const token=digest(context.token);const csrf=digest(context.csrfToken);const authority=this.authorities.admin;
    return withRuntimeConnection(authority.pool,{role:authority.role,ownerRole:'v2_schema_owner',additionalForbiddenRoles:['v2_operation_owner']},
      client=>finalizeMediaOperation(client,receipt,token,csrf));
  }

  async mediaIsPublic(id:string) {
    return this.call(this.authorities.public,'SELECT v2.media_is_public($1) AS result',[input(uuid,id)],z.boolean());
  }
}
