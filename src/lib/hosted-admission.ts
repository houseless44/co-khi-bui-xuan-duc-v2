import { AppError } from './errors';
import { hostedOrigin } from './runtime';

/** Single-process demo guard, NOT a distributed limiter. Fixed buckets prevent
 * untrusted headers from creating unbounded state. Durable login limits are separate. */
export function createAdmission(
  limits: { concurrent: number; perMinute: number },
  clock = Date.now,
) {
  let active = 0,
    used = 0,
    window = clock();
  return async function admit<T>(work: () => Promise<T>): Promise<T> {
    const now = clock();
    if (now - window >= 60_000) {
      used = 0;
      window = now;
    }
    if (active >= limits.concurrent || used >= limits.perMinute)
      throw new AppError('RATE_LIMITED', 429, 'Hệ thống đang bận. Vui lòng thử lại sau.');
    active++;
    used++;
    try {
      return await work();
    } finally {
      active--;
    }
  };
}
const key = Symbol.for('v2.hosted-admission');
type Buckets = Record<'contact' | 'chat' | 'media', ReturnType<typeof createAdmission>>;
const state = globalThis as typeof globalThis & { [key]?: Buckets };
export async function withHostedAdmission<T>(kind: keyof Buckets, work: () => Promise<T>) {
  if (!hostedOrigin()) return work();
  const buckets = (state[key] ??= {
    contact: createAdmission({ concurrent: 2, perMinute: 30 }),
    chat: createAdmission({ concurrent: 2, perMinute: 60 }),
    media: createAdmission({ concurrent: 1, perMinute: 10 }),
  });
  return buckets[kind](work);
}
