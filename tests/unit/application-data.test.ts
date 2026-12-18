import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const fixture = vi.hoisted(() => ({
  mode: 'supabase',
  mockRead: vi.fn(),
  dal: {
    publicContent: vi.fn(),
    submitContact: vi.fn(),
    listContent: vi.fn(),
    transitionContent: vi.fn(),
    saveContent: vi.fn(),
    publishContent: vi.fn(),
  },
}));
vi.mock('../../src/lib/runtime', () => ({ runtimeMode: () => fixture.mode }));
vi.mock('../../src/lib/store', () => ({ getStore: () => ({ getPublic: fixture.mockRead }) }));
vi.mock('../../src/lib/database-runtime', () => ({
  getDatabaseRuntime: () => ({ dal: fixture.dal }),
}));
import { applicationData } from '../../src/lib/application-data';
beforeEach(() => {
  vi.resetAllMocks();
  fixture.mode = 'supabase';
});
it('does not fall back to fixture data when the live DAL fails', async () => {
  fixture.dal.publicContent.mockRejectedValue(new Error('unavailable'));
  await expect(applicationData.publicContent('service')).rejects.toThrow('unavailable');
  expect(fixture.mockRead).not.toHaveBeenCalled();
});
it('reads live CMS pages until all results, retaining authenticated context', async () => {
  fixture.dal.listContent
    .mockResolvedValueOnce({ items: [{ id: '1' }], total: 2 })
    .mockResolvedValueOnce({ items: [{ id: '2' }], total: 2 });
  expect(await applicationData.listContent('session', 'project', true)).toEqual([
    { id: '1' },
    { id: '2' },
  ]);
  expect(fixture.dal.listContent.mock.calls).toEqual([
    ['session', 'project', true, 100, 0],
    ['session', 'project', true, 100, 1],
  ]);
});
it('rejects malformed mutation before calling SQL and forwards restore separately', async () => {
  const context = { token: 'session', csrfToken: 'csrf' };
  await expect(
    applicationData.mutateContent(context, 'id', { action: 'delete', version: 1 }),
  ).rejects.toThrow();
  await applicationData.mutateContent(context, 'id', { action: 'restore', version: 2 });
  expect(fixture.dal.transitionContent).toHaveBeenCalledExactlyOnceWith(
    context,
    'id',
    2,
    'restore',
  );
  expect(fixture.dal.saveContent).not.toHaveBeenCalled();
});
it('keeps contact payload and idempotency key together without retry', async () => {
  const payload = { serviceId: 'x' };
  fixture.dal.submitContact.mockRejectedValue(new Error('uncertain commit'));
  await expect(applicationData.submitContact(payload, 'key')).rejects.toThrow('uncertain commit');
  expect(fixture.dal.submitContact).toHaveBeenCalledExactlyOnceWith(payload, 'key');
});
