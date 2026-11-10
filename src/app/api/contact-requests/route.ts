import { getStore } from '@/lib/store';
import { handle, readJson } from '@/lib/http';
import { assertLocalOrigin } from '@/lib/runtime';
export async function POST(request: Request) {
  return handle(async () => {
    assertLocalOrigin(request);
    return getStore().submitContact(
      await readJson(request),
      request.headers.get('Idempotency-Key') ?? '',
    );
  });
}
