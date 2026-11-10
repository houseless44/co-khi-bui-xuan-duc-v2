import { cookies } from 'next/headers';
import { requireAdmin, sessionCookie } from '@/lib/api-auth';
import { getSessions } from '@/lib/store';
import { handle } from '@/lib/http';
export async function POST(request: Request) {
  return handle(async () => {
    const { token } = await requireAdmin(request, true);
    getSessions().revoke(token);
    (await cookies()).set(sessionCookie, '', {
      httpOnly: true,
      sameSite: 'strict',
      path: '/',
      maxAge: 0,
    });
    return { authenticated: false, mode: 'mock' };
  });
}
