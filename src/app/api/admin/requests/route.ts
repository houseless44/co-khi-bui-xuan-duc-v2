import { requireAdmin } from '@/lib/api-auth';
import { DomainError } from '@/lib/domain';
import { applicationData } from '@/lib/application-data';
import { handle } from '@/lib/http';
import { requestStatusSchema } from '@/lib/validation';
export async function GET(request: Request) {
  return handle(async () => {
    const auth = await requireAdmin(request);
    const status = new URL(request.url).searchParams.get('status');
    if (status === null || status === '')
      return { data: await applicationData.listRequests(auth.token) };
    const parsed = requestStatusSchema.safeParse(status);
    if (!parsed.success) throw new DomainError('VALIDATION_ERROR', 422, 'Trạng thái không hợp lệ.');
    return { data: await applicationData.listRequests(auth.token, parsed.data) };
  });
}
