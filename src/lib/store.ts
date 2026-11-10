import 'server-only';
import { DomainStore } from './domain';
import { SessionManager } from './session';
import { assertLocalMode } from './runtime';
import { AppError } from './errors';

const state = globalThis as typeof globalThis & {
  v2Domain?: DomainStore;
  v2Sessions?: SessionManager;
};

export function getStore() {
  assertLocalMode();
  return (state.v2Domain ??= new DomainStore());
}

export function getSessions() {
  assertLocalMode();
  const email = process.env.LOCAL_ADMIN_EMAIL;
  const password = process.env.LOCAL_ADMIN_PASSWORD;
  if (!email || !password || password.length < 16) {
    throw new AppError('AUTH_UNAVAILABLE', 503, 'Chưa cấu hình tài khoản quản trị local.');
  }
  return (state.v2Sessions ??= new SessionManager({ email, password }));
}
