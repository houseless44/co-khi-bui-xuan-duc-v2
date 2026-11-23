import { cookies } from 'next/headers';
import { requireAdmin, sessionCookie } from '@/lib/api-auth';
import { logoutAdmin } from '@/lib/auth-runtime';
import { runtimeMode, sessionCookieSecure } from '@/lib/runtime';
import { handle } from '@/lib/http';
export async function POST(request: Request) {
  return handle(async () => {
    const { token } = await requireAdmin(request, true);
    await logoutAdmin(token, request.headers.get('x-csrf-token')!);
    (await cookies()).set(sessionCookie, '', {
      httpOnly: true,
      sameSite: 'strict',
      secure: sessionCookieSecure(request),
      path: '/',
      maxAge: 0,
    });
    return { authenticated: false, mode: runtimeMode() };
  });
}
