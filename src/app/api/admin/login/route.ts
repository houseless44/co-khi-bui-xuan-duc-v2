import { cookies } from 'next/headers';
import { z } from 'zod';
import { sessionCookie } from '@/lib/api-auth';
import { DomainError } from '@/lib/domain';
import { loginAdmin } from '@/lib/auth-runtime';
import { handle, readJson } from '@/lib/http';
import { assertRequestOrigin, runtimeMode } from '@/lib/runtime';

const credentials = z
  .object({ email: z.email().max(254), password: z.string().min(1).max(256) })
  .strict();
export async function POST(request: Request) {
  return handle(async () => {
    assertRequestOrigin(request);
    const parsed = credentials.safeParse(await readJson(request));
    if (!parsed.success)
      throw new DomainError('VALIDATION_ERROR', 422, 'Kiểm tra lại thông tin đăng nhập.');
    const { token, csrfToken } = await loginAdmin(parsed.data.email, parsed.data.password);
    // Origin validation confines this runtime to loopback until hosting is approved.
    (await cookies()).set(sessionCookie, token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: new URL(request.url).protocol === 'https:',
      path: '/',
      maxAge: 8 * 3600,
    });
    return { authenticated: true, csrfToken, mode: runtimeMode() };
  });
}
