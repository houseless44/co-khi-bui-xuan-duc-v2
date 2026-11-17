import { expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { PostgresDal } from '../../src/lib/postgres-dal';
const content = {
  id: '00000000-0000-4000-8000-000000000001',
  kind: 'service',
  version: 1,
  visibility: 'draft',
  deletedAt: null,
  updatedAt: '2026-11-17T00:00:00.000Z',
  published: null,
  draft: {
    title: 'Hàn sắt',
    slug: 'han-sat',
    summary: 'Tư vấn',
    description: 'Khảo sát trước',
    category: 'Cơ khí',
    image: '/images/workshop.jpg',
    scope: [],
    sections: [],
    faqs: [],
  },
};
const context = { token: 'a'.repeat(43), csrfToken: 'b'.repeat(43) };
function fixture(result: unknown = content, error?: unknown) {
  const calls: { sql: string; values?: readonly unknown[] }[] = [];
  const release = vi.fn();
  const pool = {
    connect: vi.fn().mockResolvedValue({
      release,
      query: vi.fn(async (sql: string, values?: readonly unknown[]) => {
        calls.push({ sql, values });
        if (sql.includes('pg_roles'))
          return {
            rows: [
              {
                current_role: 'v2_admin_login',
                session_role: 'v2_admin_login',
                privileged: false,
                member_of_owner: false,
              },
            ],
          };
        if (error) throw error;
        return { rows: [{ result }] };
      }),
    }),
  };
  const dal = new PostgresDal(
    { admin: { pool, role: 'v2_admin_login' }, public: { pool, role: 'v2_admin_login' } },
    { fingerprintKey: new Uint8Array(32).fill(1), fingerprintKeyVersion: 'v1' },
  );
  return { dal, pool, calls, release };
}
it('validates/canonicalizes input before leasing and returns checked DTOs from named operations', async () => {
  const f = fixture();
  await expect(
    f.dal.createContent(context, 'service', { ...content.draft, title: ' ' }),
  ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  expect(f.pool.connect).not.toHaveBeenCalled();
  expect(await f.dal.createContent(context, 'service', content.draft)).toEqual(content);
  const op = f.calls.find((c) => c.sql.includes('create_content'))!;
  expect(op.values?.[0]).toBeInstanceOf(Buffer);
  expect(op.values?.[0]).not.toEqual(context.token);
  expect(op.sql).not.toContain(context.token);
  expect(op.sql).not.toContain('Hàn sắt');
});
it('rejects malformed provider DTOs and hides raw database details without a fallback', async () => {
  const f = fixture({ secret: 'private' });
  await expect(f.dal.getContent(context.token, content.id)).rejects.toMatchObject({
    code: 'DATABASE_UNAVAILABLE',
  });
  const broken = fixture(null, { code: 'XX000', message: 'private connection and SQL' });
  await expect(broken.dal.getContent(context.token, content.id)).rejects.toMatchObject({
    code: 'DATABASE_UNAVAILABLE',
    message: 'Kết nối dữ liệu chưa khả dụng.',
  });
  expect(broken.pool.connect).toHaveBeenCalledTimes(1);
});
it('maps only explicitly raised business errors and never retries an unknown commit outcome', async () => {
  const f = fixture(null, { code: '40001', message: 'VERSION_CONFLICT' });
  await expect(f.dal.saveContent(context, content.id, 1, content.draft)).rejects.toMatchObject({
    code: 'VERSION_CONFLICT',
    status: 409,
  });
  expect(f.pool.connect).toHaveBeenCalledTimes(1);
});
it('rejects invalid session tokens and limits before any SQL', async () => {
  const f = fixture();
  await expect(f.dal.getContent('invalid', content.id)).rejects.toMatchObject({
    code: 'UNAUTHENTICATED',
  });
  await expect(f.dal.listContacts(context.token, undefined, 101)).rejects.toMatchObject({
    code: 'VALIDATION_ERROR',
  });
  expect(f.pool.connect).not.toHaveBeenCalled();
});
it('rejects an upload receipt pointing at a different immutable object and forged finalize facts',async()=>{
  const f=fixture({id:content.id,bucket:'v2-media',objectKey:'v2/00000000-0000-4000-8000-000000000099.webp',version:1,uploadExpiresAt:'2030-11-17T00:00:00.000Z'});
  await expect(f.dal.initMedia(context,'image/png')).rejects.toMatchObject({code:'DATABASE_UNAVAILABLE'});
  const forged=fixture();
  await expect(forged.dal.finalizeMedia(context,{assetId:content.id})).rejects.toMatchObject({code:'MEDIA_VERIFICATION_FAILED'});
  expect(forged.calls.some(call=>call.sql.includes('finalize_media'))).toBe(false);
});
