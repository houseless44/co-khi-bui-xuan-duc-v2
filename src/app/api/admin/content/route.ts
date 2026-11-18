import { z } from 'zod';
import { requireAdmin } from '@/lib/api-auth';
import { DomainError } from '@/lib/domain';
import { applicationData } from '@/lib/application-data';
import { handle, readJson } from '@/lib/http';
import { contentDraftSchema, contentKindSchema } from '@/lib/validation';
import { assertMediaReference } from '@/lib/media';

const createSchema = z.object({ kind: contentKindSchema, draft: contentDraftSchema }).strict();
export async function GET(request: Request) {
  return handle(async () => {
    const auth = await requireAdmin(request);
    const query = new URL(request.url).searchParams;
    const kind = contentKindSchema.safeParse(query.get('kind') ?? 'service');
    if (!kind.success || (query.has('trash') && !['0', '1'].includes(query.get('trash')!)))
      throw new DomainError('VALIDATION_ERROR', 422, 'Bộ lọc không hợp lệ.');
    return {
      data: await applicationData.listContent(auth.token, kind.data, query.get('trash') === '1'),
    };
  });
}
export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAdmin(request, true);
    const parsed = createSchema.safeParse(await readJson(request, 131_072));
    if (!parsed.success)
      throw new DomainError('VALIDATION_ERROR', 422, 'Kiểm tra nội dung đã nhập.');
    await assertMediaReference(parsed.data.draft.image);
    return {
      data: await applicationData.createContent(
        { token: auth.token, csrfToken: auth.session.csrfToken },
        parsed.data.kind,
        parsed.data.draft,
      ),
    };
  });
}
