import { z } from 'zod';
import { requireAdmin } from '@/lib/api-auth';
import { articleData } from '@/lib/article-data';
import { handle, readJson } from '@/lib/http';
import { articleDraftSchema } from '@/lib/article-validation';
import { assertMediaReference } from '@/lib/media';
import { DomainError } from '@/lib/domain';

const createSchema = z.object({ draft: articleDraftSchema }).strict();
export async function GET(request: Request) {
  return handle(async () => {
    const auth = await requireAdmin(request);
    const query = new URL(request.url).searchParams;
    if (
      [...query.keys()].some((key) => key !== 'trash') ||
      query.getAll('trash').length > 1 ||
      (query.has('trash') && !['0', '1'].includes(query.get('trash')!))
    )
      throw new DomainError('VALIDATION_ERROR', 400, 'Bộ lọc không hợp lệ.');
    return { data: await articleData.list(auth.token, query.get('trash') === '1') };
  });
}
export async function POST(request: Request) {
  return handle(async () => {
    await requireAdmin(request, true);
    const parsed = createSchema.safeParse(await readJson(request, 262_144));
    if (!parsed.success)
      throw new DomainError('VALIDATION_ERROR', 422, 'Kiểm tra nội dung bài viết.');
    if (parsed.data.draft.image) await assertMediaReference(parsed.data.draft.image);
    const auth = await requireAdmin(request, true);
    return {
      data: await articleData.create(
        { token: auth.token, csrfToken: auth.session.csrfToken },
        parsed.data.draft,
      ),
    };
  });
}
