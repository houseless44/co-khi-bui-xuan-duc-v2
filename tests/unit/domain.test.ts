import { describe, expect, it } from 'vitest';
import { DomainError, DomainStore } from '../../src/lib/domain';
import { initialContent } from '../../src/lib/fixtures';

const draft = { ...initialContent()[0].draft, title: 'New service', slug: 'new-service' };
const key = 'contact-0123456789';
const form = {
  name: 'Nguyen An',
  phone: '0912345678',
  serviceId: 'service-1',
  serviceRevision: 1,
  description: 'Can tu van',
};

function expectDomainError(action: () => unknown, code: string, status = 409) {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(DomainError);
    expect(error).toMatchObject({ code, status });
    return error as DomainError;
  }
  throw new Error(`Expected ${code}`);
}

describe('CMS domain', () => {
  it('starts with cloned fixtures and returns only published content', () => {
    const source = initialContent();
    const store = new DomainStore(source);
    source[0].draft.title = 'mutated input';
    const publicService = store.getPublic('service')[0];
    publicService.title = 'mutated output';
    publicService.scope.push('unexpected');
    expect(store.getPublicBySlug('service', 'han-nhom')?.title).toBe(
      initialContent()[0].draft.title,
    );
    expect(store.listContent('service')[0].draft.title).toBe(initialContent()[0].draft.title);
    expect(store.getPublic('service')).toHaveLength(5);
  });

  it('creates draft, publishes snapshots and keeps edits private', () => {
    const store = new DomainStore([]);
    const created = store.createContent('service', draft);
    expect(created).toMatchObject({
      visibility: 'draft',
      version: 1,
      published: null,
      deletedAt: null,
    });
    expect(store.getPublic('service')).toEqual([]);
    const published = store.mutateContent(created.id, { action: 'publish', version: 1 });
    expect(published.published).toMatchObject({ title: draft.title, revision: 1 });
    const changed = store.mutateContent(created.id, {
      action: 'save',
      version: 2,
      draft: { ...draft, title: 'Changed', slug: 'changed-service' },
    });
    expect(changed.draft.title).toBe('Changed');
    expect(store.getPublicBySlug('service', draft.slug)?.title).toBe(draft.title);
    expect(store.getPublicBySlug('service', 'changed-service')).toBeNull();
    const next = store.mutateContent(created.id, { action: 'publish', version: 3 });
    expect(next.published).toMatchObject({ title: 'Changed', revision: 2 });
    expect(store.getPublicBySlug('service', draft.slug)).toBeNull();
  });

  it('rejects stale operations without changing the draft or publication', () => {
    const store = new DomainStore();
    const original = store.listContent('service')[0];
    store.mutateContent(original.id, {
      action: 'save',
      version: 1,
      draft: { ...original.draft, title: 'Working' },
    });
    const before = store.listContent('service')[0];
    expectDomainError(
      () => store.mutateContent(original.id, { action: 'publish', version: 1 }),
      'VERSION_CONFLICT',
    );
    expectDomainError(
      () => store.mutateContent(original.id, { action: 'save', version: 1, draft }),
      'VERSION_CONFLICT',
    );
    expect(store.listContent('service')[0]).toEqual(before);
  });

  it('hide and trash gate public reads; restore clears publication and preserves revision sequence', () => {
    const store = new DomainStore();
    const item = store.listContent('service')[0];
    const hidden = store.mutateContent(item.id, { action: 'hide', version: 1 });
    expect(hidden.visibility).toBe('hidden');
    expect(store.getPublicBySlug('service', item.draft.slug)).toBeNull();
    const republished = store.mutateContent(item.id, { action: 'publish', version: 2 });
    expect(republished.published?.revision).toBe(2);
    const trashed = store.mutateContent(item.id, { action: 'trash', version: 3 });
    expect(trashed.deletedAt).toBeTruthy();
    expect(store.listContent('service')).toHaveLength(4);
    expect(store.listContent('service', true)).toHaveLength(1);
    expect(store.getPublicBySlug('service', item.draft.slug)).toBeNull();
    expectDomainError(
      () => store.mutateContent(item.id, { action: 'publish', version: 4 }),
      'CONTENT_TRASHED',
    );
    const restored = store.mutateContent(item.id, { action: 'restore', version: 4 });
    expect(restored).toMatchObject({ visibility: 'draft', deletedAt: null, published: null });
    expect(store.getPublicBySlug('service', item.draft.slug)).toBeNull();
    expect(
      store.mutateContent(item.id, { action: 'publish', version: 5 }).published?.revision,
    ).toBe(3);
  });

  it('reserves both current public and draft slugs, including trash', () => {
    const store = new DomainStore();
    const item = store.listContent('service')[0];
    expectDomainError(() => store.createContent('project', item.draft), 'SLUG_CONFLICT');
    store.mutateContent(item.id, {
      action: 'save',
      version: 1,
      draft: { ...item.draft, slug: 'renamed-service' },
    });
    expectDomainError(() => store.createContent('service', item.draft), 'SLUG_CONFLICT');
    expectDomainError(
      () => store.createContent('service', { ...draft, slug: 'renamed-service' }),
      'SLUG_CONFLICT',
    );
    store.mutateContent(item.id, { action: 'trash', version: 2 });
    expectDomainError(() => store.createContent('service', item.draft), 'SLUG_CONFLICT');
  });

  it('validates method boundaries and returns field errors', () => {
    const store = new DomainStore();
    const error = expectDomainError(
      () => store.createContent('service', { ...draft, title: ' ' }),
      'VALIDATION_ERROR',
      422,
    );
    expect(error.fields?.title).toBeTruthy();
    expectDomainError(() => store.getPublic('wrong' as 'service'), 'VALIDATION_ERROR', 422);
    expectDomainError(
      () => store.mutateContent('missing-id', { action: 'hide', version: 1 }),
      'NOT_FOUND',
      404,
    );
    expectDomainError(
      () => store.mutateContent('service-1', { action: 'restore', version: 1 }),
      'INVALID_ACTION',
    );
  });

  it('does not retain caller references on create and save', () => {
    const store = new DomainStore([]);
    const input = structuredClone(draft);
    const created = store.createContent('project', input);
    input.scope.push('mutated input');
    created.draft.scope.push('mutated output');
    expect(store.listContent('project')[0].draft.scope).toEqual(draft.scope);
    const savedDraft = { ...draft, scope: ['Replacement'] };
    store.mutateContent(created.id, { action: 'save', version: 1, draft: savedDraft });
    savedDraft.scope.push('mutated after save');
    expect(store.listContent('project')[0].draft.scope).toEqual(['Replacement']);
  });
});

describe('contact domain', () => {
  it('creates one new request with a limited immutable service snapshot', () => {
    const store = new DomainStore();
    const response = store.submitContact(form, key);
    expect(Object.keys(response).sort()).toEqual(['createdAt', 'receipt']);
    const request = store.listRequests()[0];
    expect(request).toMatchObject({
      receipt: response.receipt,
      status: 'new',
      version: 1,
      phone: '+84912345678',
      location: '',
      timeframe: '',
    });
    expect(Object.keys(request.serviceSnapshot).sort()).toEqual([
      'id',
      'revision',
      'slug',
      'summary',
      'title',
    ]);
    const snapshot = structuredClone(request.serviceSnapshot);
    store.mutateContent('service-1', {
      action: 'save',
      version: 1,
      draft: { ...initialContent()[0].draft, title: 'Updated' },
    });
    store.mutateContent('service-1', { action: 'publish', version: 2 });
    store.mutateContent('service-1', { action: 'trash', version: 3 });
    request.serviceSnapshot.title = 'tampered output';
    expect(store.getRequest(request.id).serviceSnapshot).toEqual(snapshot);
  });

  it('replays canonical payload receipts before service availability checks', () => {
    const store = new DomainStore();
    const response = store.submitContact(form, key);
    store.mutateContent('service-1', { action: 'hide', version: 1 });
    expect(
      store.submitContact(
        { ...form, name: ' Nguyen An ', phone: '+84 912 345 678', location: ' ', timeframe: '' },
        key,
      ),
    ).toEqual(response);
    expect(store.listRequests()).toHaveLength(1);
    expectDomainError(
      () => store.submitContact({ ...form, description: 'Different' }, key),
      'IDEMPOTENCY_CONFLICT',
    );
    expect(store.listRequests()).toHaveLength(1);
    expectDomainError(() => store.submitContact(form, 'other-key-01234567'), 'SERVICE_UNAVAILABLE');
  });

  it('requires explicit review of a changed service revision and keeps failed keys unused', () => {
    const store = new DomainStore();
    store.mutateContent('service-1', { action: 'publish', version: 1 });
    const error = expectDomainError(() => store.submitContact(form, key), 'SERVICE_CHANGED');
    expect(error.service).toMatchObject({ id: 'service-1', revision: 2 });
    expect(store.listRequests()).toEqual([]);
    const response = store.submitContact({ ...form, serviceRevision: 2 }, key);
    expect(response.receipt).toBeTruthy();
    expect(store.listRequests()).toHaveLength(1);
  });

  it('rejects projects, missing/trashed services and invalid form extras', () => {
    const store = new DomainStore();
    expectDomainError(
      () => store.submitContact({ ...form, serviceId: 'project-1' }, key),
      'SERVICE_UNAVAILABLE',
    );
    expectDomainError(
      () => store.submitContact({ ...form, serviceId: 'not-found' }, key),
      'SERVICE_UNAVAILABLE',
    );
    store.mutateContent('service-1', { action: 'trash', version: 1 });
    expectDomainError(() => store.submitContact(form, key), 'SERVICE_UNAVAILABLE');
    expectDomainError(
      () => store.submitContact({ ...form, transcript: 'private' }, key),
      'VALIDATION_ERROR',
      422,
    );
    expect(store.listRequests()).toEqual([]);
  });

  it('supports five statuses with optimistic version checking and cloned reads', () => {
    const store = new DomainStore();
    store.submitContact(form, key);
    const request = store.listRequests()[0];
    let version = 1;
    for (const status of ['contacted', 'in_progress', 'completed', 'cancelled', 'new'] as const) {
      const updated = store.updateRequest(request.id, { version, status });
      expect(updated).toMatchObject({ status, version: version + 1 });
      version += 1;
    }
    expectDomainError(
      () => store.updateRequest(request.id, { version: 1, status: 'cancelled' }),
      'VERSION_CONFLICT',
    );
    expectDomainError(
      () => store.updateRequest(request.id, { version, status: 'other' }),
      'VALIDATION_ERROR',
      422,
    );
    expect(store.listRequests('completed')).toEqual([]);
    const read = store.getRequest(request.id);
    read.description = 'tampered';
    expect(store.getRequest(request.id).description).toBe(form.description);
    expectDomainError(() => store.getRequest('missing-id'), 'NOT_FOUND', 404);
  });

  it('does not consume a key when validation fails or couple a new key to another submission', () => {
    const store = new DomainStore();
    expectDomainError(
      () => store.submitContact({ ...form, description: ' ' }, key),
      'VALIDATION_ERROR',
      422,
    );
    const first = store.submitContact(form, key);
    first.receipt = 'mutated output';
    const replay = store.submitContact(form, key);
    expect(replay.receipt).not.toBe('mutated output');
    const second = store.submitContact(form, 'different-key-01234');
    expect(second.receipt).not.toBe(replay.receipt);
    expect(store.listRequests()).toHaveLength(2);
  });
});
