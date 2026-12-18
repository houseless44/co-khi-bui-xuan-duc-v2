import 'server-only';
import { cookies } from 'next/headers';
import { AppError } from './errors';
import { verifyAdmin } from './auth-runtime';
import { assertRequestOrigin } from './runtime';

export const sessionCookie = 'v2-admin-session';

export async function requireAdmin(request: Request, mutate = false) {
  assertRequestOrigin(request);
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) throw new AppError('UNAUTHENTICATED', 401, 'Vui lòng đăng nhập để tiếp tục.');
  const csrf = request.headers.get('x-csrf-token');
  if (mutate && !csrf) throw new AppError('CSRF_REJECTED', 403, 'Không xác minh được thao tác.');
  const session = await verifyAdmin(token, mutate ? csrf! : undefined);
  return { session, token };
}
