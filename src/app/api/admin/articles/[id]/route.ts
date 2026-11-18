import { requireAdmin } from '@/lib/api-auth';
import { articleData } from '@/lib/article-data';
import { handle, readJson } from '@/lib/http';
import { articleMutationSchema } from '@/lib/article-validation';
import { assertMediaReference } from '@/lib/media';
import { DomainError } from '@/lib/domain';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAdmin(request, true);
    const parsed = articleMutationSchema.safeParse(await readJson(request, 262_144));
    if (!parsed.success)
      throw new DomainError('VALIDATION_ERROR', 422, 'Thao tác bài viết không hợp lệ.');
    const id = (await context.params).id;
    const input = parsed.data;
    const image =
      input.action === 'save'
        ? input.draft.image
        : input.action === 'publish'
          ? (await articleData.get(auth.token, id)).draft.image
          : '';
    if (image) await assertMediaReference(image);
    await requireAdmin(request, true);
    return {
      data: await articleData.mutate(
        { token: auth.token, csrfToken: auth.session.csrfToken },
        id,
        input,
      ),
    };
  });
}
