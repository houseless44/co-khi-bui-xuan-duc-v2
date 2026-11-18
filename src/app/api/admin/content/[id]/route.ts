import { requireAdmin } from '@/lib/api-auth';
import { applicationData } from '@/lib/application-data';
import { handle, readJson } from '@/lib/http';
import { assertMediaReference } from '@/lib/media';
import { contentMutationSchema } from '@/lib/validation';
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAdmin(request, true);
    const input = await readJson(request, 131_072);
    const parsed = contentMutationSchema.safeParse(input);
    if (parsed.success && parsed.data.action === 'save')
      await assertMediaReference(parsed.data.draft.image);
    return {
      data: await applicationData.mutateContent(
        { token: auth.token, csrfToken: auth.session.csrfToken },
        (await context.params).id,
        input,
      ),
    };
  });
}
