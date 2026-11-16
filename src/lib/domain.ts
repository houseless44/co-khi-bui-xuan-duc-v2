import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { initialContent } from './fixtures';
import { registerPublicError } from './errors';
import type {
  ContentDraft,
  ContentKind,
  ContentRecord,
  ContactInput,
  ContactRequest,
  PublicContent,
  RequestStatus,
} from './types';
import {
  contactInputSchema,
  contentDraftSchema,
  contentKindSchema,
  contentMutationSchema,
  contentRecordSchema,
  idempotencyKeySchema,
  identifierSchema,
  requestMutationSchema,
  requestStatusSchema,
} from './validation';

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
    public readonly fields?: Record<string, string>,
    public readonly service?: PublicContent,
  ) {
    super(message);
    this.name = 'DomainError';
    registerPublicError(this);
  }
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fields: Record<string, string> = Object.create(null);
  for (const issue of result.error.issues) {
    const field = issue.path.length ? issue.path.join('.') : '_form';
    fields[field] ??= issue.message;
  }
  throw new DomainError('VALIDATION_ERROR', 422, 'Kiểm tra lại thông tin đã nhập.', fields);
}

type Receipt = { receipt: string; createdAt: string };
type Deduplication = { payloadHash: string; response: Receipt };

/** Fixture-backed, synchronous, single-process state. This is not durable database persistence. */
export class DomainStore {
  private readonly contents = new Map<string, ContentRecord>();
  private readonly requests = new Map<string, ContactRequest>();
  private readonly dedupe = new Map<string, Deduplication>();
  // Kept independently of the active publication so hide/trash/restore cannot reuse a revision.
  private readonly revisions = new Map<string, number>();

  constructor(initial: ContentRecord[] = initialContent()) {
    const records = parse(z.array(contentRecordSchema), initial);
    for (const record of records) {
      if (
        this.contents.has(record.id) ||
        (record.published &&
          (record.published.id !== record.id || record.published.kind !== record.kind)) ||
        (record.visibility === 'published' && !record.published)
      ) {
        throw new DomainError('VALIDATION_ERROR', 422, 'Dữ liệu nội dung ban đầu không nhất quán.');
      }
      this.assertSlugAvailable(record.draft.slug, record.id);
      if (record.published) this.assertSlugAvailable(record.published.slug, record.id);
      this.contents.set(record.id, structuredClone(record));
      this.revisions.set(record.id, record.published?.revision ?? 0);
    }
  }

  getPublic(kind: ContentKind): PublicContent[] {
    const parsedKind = parse(contentKindSchema, kind);
    return structuredClone(
      [...this.contents.values()]
        .filter((record) => record.kind === parsedKind && this.isPublic(record))
        .map((record) => record.published!),
    );
  }

  getPublicBySlug(kind: ContentKind, slug: string): PublicContent | null {
    const parsedSlug = parse(contentDraftSchema.shape.slug, slug);
    return this.getPublic(kind).find((record) => record.slug === parsedSlug) ?? null;
  }

  listContent(kind?: ContentKind, trash = false): ContentRecord[] {
    const parsedKind = kind === undefined ? undefined : parse(contentKindSchema, kind);
    const parsedTrash = parse(z.boolean(), trash);
    return structuredClone(
      [...this.contents.values()].filter(
        (record) =>
          (parsedKind === undefined || record.kind === parsedKind) &&
          Boolean(record.deletedAt) === parsedTrash,
      ),
    );
  }

  createContent(kind: ContentKind, draft: unknown): ContentRecord {
    const parsedKind = parse(contentKindSchema, kind);
    const parsedDraft = parse(contentDraftSchema, draft);
    this.assertSlugAvailable(parsedDraft.slug);
    const record: ContentRecord = {
      id: randomUUID(),
      kind: parsedKind,
      draft: structuredClone(parsedDraft),
      published: null,
      visibility: 'draft',
      deletedAt: null,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    this.contents.set(record.id, record);
    this.revisions.set(record.id, 0);
    return structuredClone(record);
  }

  mutateContent(id: string, input: unknown): ContentRecord {
    const parsedId = parse(identifierSchema, id);
    const mutation = parse(contentMutationSchema, input);
    const current = this.contents.get(parsedId);
    if (!current) throw new DomainError('NOT_FOUND', 404, 'Không tìm thấy nội dung.');
    this.assertVersion(current.version, mutation.version);
    if (current.deletedAt && mutation.action !== 'restore') {
      throw new DomainError(
        'CONTENT_TRASHED',
        409,
        'Khôi phục nội dung trước khi chỉnh sửa hoặc xuất bản.',
      );
    }
    if (!current.deletedAt && mutation.action === 'restore') {
      throw new DomainError('INVALID_ACTION', 409, 'Nội dung này không nằm trong thùng rác.');
    }
    const next = structuredClone(current);
    const now = new Date().toISOString();
    switch (mutation.action) {
      case 'save':
        this.assertSlugAvailable(mutation.draft.slug, id);
        next.draft = structuredClone(mutation.draft);
        break;
      case 'publish': {
        const draft: ContentDraft = parse(contentDraftSchema, next.draft);
        this.assertSlugAvailable(draft.slug, id);
        const revision = (this.revisions.get(id) ?? 0) + 1;
        next.published = {
          ...structuredClone(draft),
          id,
          kind: next.kind,
          revision,
          publishedAt: now,
        };
        next.visibility = 'published';
        this.revisions.set(id, revision);
        break;
      }
      case 'hide':
        next.visibility = 'hidden';
        break;
      case 'trash':
        next.deletedAt = now;
        break;
      case 'restore':
        next.deletedAt = null;
        next.visibility = 'draft';
        next.published = null;
        break;
    }
    next.version += 1;
    next.updatedAt = now;
    this.contents.set(id, next);
    return structuredClone(next);
  }

  listRequests(status?: RequestStatus): ContactRequest[] {
    const parsedStatus = status === undefined ? undefined : parse(requestStatusSchema, status);
    return structuredClone(
      [...this.requests.values()]
        .filter((request) => parsedStatus === undefined || request.status === parsedStatus)
        .reverse(),
    );
  }

  getRequest(id: string): ContactRequest {
    const parsedId = parse(identifierSchema, id);
    const request = this.requests.get(parsedId);
    if (!request) throw new DomainError('NOT_FOUND', 404, 'Không tìm thấy yêu cầu liên hệ.');
    return structuredClone(request);
  }

  updateRequest(id: string, input: unknown): ContactRequest {
    const mutation = parse(requestMutationSchema, input);
    const request = this.getRequest(id);
    this.assertVersion(request.version, mutation.version);
    request.status = mutation.status;
    request.version += 1;
    this.requests.set(id, request);
    return structuredClone(request);
  }

  submitContact(input: unknown, idempotencyKey: string): Receipt {
    const key = parse(idempotencyKeySchema, idempotencyKey);
    const contact: ContactInput = parse(contactInputSchema, input);
    const payloadHash = createHash('sha256').update(JSON.stringify(contact)).digest('hex');
    const previous = this.dedupe.get(key);
    // A committed request is replayed before checking later service changes or visibility.
    if (previous) {
      if (previous.payloadHash !== payloadHash) {
        throw new DomainError(
          'IDEMPOTENCY_CONFLICT',
          409,
          'Mã gửi đã được dùng cho nội dung khác.',
        );
      }
      return structuredClone(previous.response);
    }
    const record = this.contents.get(contact.serviceId);
    if (!record || record.kind !== 'service' || !this.isPublic(record)) {
      throw new DomainError(
        'SERVICE_UNAVAILABLE',
        409,
        'Dịch vụ hiện không khả dụng. Vui lòng chọn lại.',
      );
    }
    const service = record.published!;
    if (service.revision !== contact.serviceRevision) {
      throw new DomainError(
        'SERVICE_CHANGED',
        409,
        'Dịch vụ đã cập nhật. Vui lòng kiểm tra trước khi gửi lại.',
        undefined,
        structuredClone(service),
      );
    }
    const request: ContactRequest = {
      ...contact,
      id: randomUUID(),
      receipt: randomUUID(),
      status: 'new',
      version: 1,
      createdAt: new Date().toISOString(),
      serviceSnapshot: {
        id: service.id,
        title: service.title,
        slug: service.slug,
        revision: service.revision,
        summary: service.summary,
      },
    };
    const response = { receipt: request.receipt, createdAt: request.createdAt };
    // No async boundary: validation, service snapshot, request and dedupe update complete in one local turn.
    this.requests.set(request.id, request);
    this.dedupe.set(key, { payloadHash, response: structuredClone(response) });
    return structuredClone(response);
  }

  private isPublic(record: ContentRecord): boolean {
    return (
      record.visibility === 'published' && record.deletedAt === null && record.published !== null
    );
  }

  private assertVersion(actual: number, expected: number): void {
    if (actual !== expected)
      throw new DomainError(
        'VERSION_CONFLICT',
        409,
        'Dữ liệu đã thay đổi. Vui lòng tải lại trước khi lưu.',
      );
  }

  private assertSlugAvailable(slug: string, ownId?: string): void {
    if (
      [...this.contents.values()].some(
        (record) =>
          record.id !== ownId && (record.draft.slug === slug || record.published?.slug === slug),
      )
    ) {
      throw new DomainError('SLUG_CONFLICT', 409, 'Đường dẫn đã được sử dụng.', {
        slug: 'Chọn đường dẫn khác.',
      });
    }
  }
}
