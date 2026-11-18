import { requireAdmin } from '@/lib/api-auth';
import { applicationData } from '@/lib/application-data';
import { handle, readJson } from '@/lib/http';
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAdmin(request);
    return { data: await applicationData.getRequest(auth.token, (await context.params).id) };
  });
}
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const auth = await requireAdmin(request, true);
    return {
      data: await applicationData.updateRequest(
        { token: auth.token, csrfToken: auth.session.csrfToken },
        (await context.params).id,
        await readJson(request),
      ),
    };
  });
}
