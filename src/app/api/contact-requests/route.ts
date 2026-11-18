import { applicationData } from '@/lib/application-data';
import { handle, readJson } from '@/lib/http';
import { assertRequestOrigin } from '@/lib/runtime';
export async function POST(request: Request) {
  return handle(async () => {
    assertRequestOrigin(request);
    return applicationData.submitContact(
      await readJson(request),
      request.headers.get('Idempotency-Key') ?? '',
    );
  });
}
