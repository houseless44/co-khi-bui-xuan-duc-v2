import { createHash, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { AppError } from './errors';

const derive = promisify(scrypt);
const idleLimit = 30 * 60_000;
const absoluteLimit = 8 * 60 * 60_000;
const loginWindow = 15 * 60_000;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
interface Session {
  csrfToken: string;
  createdAt: number;
  touchedAt: number;
}

/** Local contract implementation only; distributed/provider sessions require the live adapter. */
export class SessionManager {
  private sessions = new Map<string, Session>();
  private attempts = new Map<string, { count: number; expires: number }>();
  private readonly salt = randomBytes(16);
  private readonly hash: Buffer;
  private readonly email: string;
  private readonly clock: () => number;

  constructor(options: { email: string; password: string; clock?: () => number }) {
    if (!options.email || options.password.length < 16 || options.password.length > 256)
      throw new Error('Local credentials must be explicitly configured within supported limits.');
    this.hash = scryptSync(options.password, this.salt, 64);
    this.email = options.email.trim().toLowerCase();
    this.clock = options.clock ?? Date.now;
  }

  async login(email: string, password: string, clientId: string) {
    this.prune();
    const time = this.clock();
    // The loopback server has one trusted local client identity; no forwarded headers are trusted.
    const key = digest(clientId);
    const previous = this.attempts.get(key);
    const attempt =
      previous && previous.expires > time ? previous : { count: 0, expires: time + loginWindow };
    if (attempt.count >= 10)
      throw new AppError('RATE_LIMITED', 429, 'Quá nhiều lần đăng nhập. Vui lòng thử lại sau.');
    attempt.count += 1; // Reserve before asynchronous password work to prevent concurrent bypass.
    this.attempts.set(key, attempt);
    const candidate = (await derive(password.slice(0, 256), this.salt, 64)) as Buffer;
    if (!timingSafeEqual(candidate, this.hash) || email.trim().toLowerCase() !== this.email) {
      throw new AppError('INVALID_CREDENTIALS', 401, 'Thông tin đăng nhập không hợp lệ.');
    }
    if (this.sessions.size >= 100)
      throw new AppError('SESSION_LIMIT', 429, 'Vui lòng đăng xuất phiên cũ trước khi tiếp tục.');
    const token = randomBytes(32).toString('base64url');
    const session = {
      csrfToken: randomBytes(32).toString('base64url'),
      createdAt: time,
      touchedAt: time,
    };
    this.sessions.set(digest(token), session);
    return { token, csrfToken: session.csrfToken };
  }

  verify(token: string | undefined): Session | null {
    if (!token || token.length > 128) return null;
    const key = digest(token);
    const session = this.sessions.get(key);
    const time = this.clock();
    if (!session) return null;
    if (time - session.touchedAt >= idleLimit || time - session.createdAt >= absoluteLimit) {
      this.sessions.delete(key);
      return null;
    }
    session.touchedAt = time;
    return { ...session };
  }

  authorize(token: string | undefined, csrf: string | null) {
    const session = this.verify(token);
    if (!session)
      throw new AppError(
        'UNAUTHENTICATED',
        401,
        'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
      );
    if (
      !csrf ||
      !/^[A-Za-z0-9_-]{43}$/.test(csrf) ||
      !timingSafeEqual(Buffer.from(csrf), Buffer.from(session.csrfToken))
    ) {
      throw new AppError(
        'CSRF_REJECTED',
        403,
        'Không xác minh được thao tác. Vui lòng tải lại trang.',
      );
    }
    return session;
  }

  revoke(token: string | undefined) {
    if (token) this.sessions.delete(digest(token));
  }

  private prune() {
    const time = this.clock();
    for (const [key, value] of this.attempts) if (value.expires <= time) this.attempts.delete(key);
    for (const [key, value] of this.sessions) {
      if (time - value.touchedAt >= idleLimit || time - value.createdAt >= absoluteLimit)
        this.sessions.delete(key);
    }
  }
}
