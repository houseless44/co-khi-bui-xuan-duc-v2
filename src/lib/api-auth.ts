import 'server-only';
import { cookies } from 'next/headers';
import { AppError } from './errors';
import { getSessions } from './store';
import { assertLocalMode, assertLocalOrigin } from './runtime';

export const sessionCookie = 'v2-admin-session';

export async function requireAdmin(request: Request, mutate = false) {
  assertLocalMode();
  assertLocalOrigin(request);
  const token = (await cookies()).get(sessionCookie)?.value;
  const sessions = getSessions();
  const session = mutate
    ? sessions.authorize(token, request.headers.get('x-csrf-token'))
    : sessions.verify(token);
  if (!session) throw new AppError('UNAUTHENTICATED', 401, 'Vui lòng đăng nhập để tiếp tục.');
  return { session, token };
}
