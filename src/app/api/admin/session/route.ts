import { cookies } from 'next/headers';
import { sessionCookie } from '@/lib/api-auth';
import { getSessions } from '@/lib/store';
import { handle } from '@/lib/http';
import { assertLocalOrigin } from '@/lib/runtime';

export async function GET(request: Request) {
  return handle(async () => {
    assertLocalOrigin(request);
    const session = getSessions().verify((await cookies()).get(sessionCookie)?.value);
    return {
      authenticated: Boolean(session),
      ...(session ? { csrfToken: session.csrfToken } : {}),
      mode: 'mock',
    };
  });
}
