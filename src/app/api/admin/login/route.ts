import { cookies } from 'next/headers';
import { z } from 'zod';
import { sessionCookie } from '@/lib/api-auth';
import { DomainError } from '@/lib/domain';
import { getSessions } from '@/lib/store';
import { handle, readJson } from '@/lib/http';
import { assertLocalOrigin } from '@/lib/runtime';

const credentials = z
  .object({ email: z.email().max(254), password: z.string().min(1).max(256) })
  .strict();
export async function POST(request: Request) {
  return handle(async () => {
    assertLocalOrigin(request);
    const parsed = credentials.safeParse(await readJson(request));
    if (!parsed.success)
      throw new DomainError('VALIDATION_ERROR', 422, 'Kiểm tra lại thông tin đăng nhập.');
    const { token, csrfToken } = await getSessions().login(
      parsed.data.email,
      parsed.data.password,
      'loopback',
    );
    // Loopback HTTP is the only exception to Secure. Live HTTPS is a separate, unenabled adapter.
    (await cookies()).set(sessionCookie, token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: new URL(request.url).protocol === 'https:',
      path: '/',
      maxAge: 8 * 3600,
    });
    return { authenticated: true, csrfToken, mode: 'mock' };
  });
}
