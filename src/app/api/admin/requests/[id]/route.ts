import { requireAdmin } from '@/lib/api-auth';
import { getStore } from '@/lib/store';
import { handle, readJson } from '@/lib/http';
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireAdmin(request);
    return { data: getStore().getRequest((await context.params).id) };
  });
}
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireAdmin(request, true);
    return { data: getStore().updateRequest((await context.params).id, await readJson(request)) };
  });
}
