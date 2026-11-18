import { cookies } from 'next/headers';
import { sessionCookie } from '@/lib/api-auth';
import { verifyAdmin } from '@/lib/auth-runtime';
import { isPublicError } from '@/lib/errors';
import { handle } from '@/lib/http';
import { assertRequestOrigin, runtimeMode } from '@/lib/runtime';

export async function GET(request: Request) {
  return handle(async () => {
    assertRequestOrigin(request);
    let session;
    try {
      session = await verifyAdmin((await cookies()).get(sessionCookie)?.value);
    } catch (error) {
      if (!isPublicError(error) || error.status !== 401) throw error;
    }
    return {
      authenticated: Boolean(session),
      ...(session ? { csrfToken: session.csrfToken } : {}),
      mode: runtimeMode(),
    };
  });
}
