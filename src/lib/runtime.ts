import { AppError } from './errors';

/** Activation is operator-controlled after manifest approval, never inferred from a URL.
 * B3 hosting remains disabled; B2 can run against Supabase from loopback only. */
export function runtimeMode(
  env: Record<string, string | undefined> = process.env,
): 'mock' | 'supabase' {
  if (env.APP_MODE === 'mock') {
    assertLocalMode(env);
    return 'mock';
  }
  if (
    env.APP_MODE === 'supabase' &&
    env.V2_LIVE_APPROVED === '1' &&
    !env.VERCEL &&
    !env.NETLIFY &&
    !env.RENDER
  )
    return 'supabase';
  throw new AppError('RUNTIME_UNAVAILABLE', 503, 'Môi trường dữ liệu chưa được cấu hình.');
}

export function assertRequestOrigin(request: Request) {
  runtimeMode();
  assertLocalOrigin(request);
}

/** A mock server is deliberately unusable as a hosted production backend. */
export function assertLocalMode(env: Record<string, string | undefined> = process.env) {
  if (
    env.APP_MODE !== 'mock' ||
    env.ALLOW_LOCAL_MOCK !== '1' ||
    env.VERCEL ||
    env.NETLIFY ||
    env.RENDER
  ) {
    throw new AppError(
      'LOCAL_MODE_REQUIRED',
      503,
      'Môi trường hiện tại chưa được cấu hình để phục vụ yêu cầu.',
    );
  }
}

export function assertLocalOrigin(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  const host = request.headers.get('host') ?? url.host;
  // Next may normalize its internal URL to localhost. The actual Host must still
  // be a strict loopback authority; forwarded-host headers are never trusted.
  const validHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host);
  if (
    !validHost ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    (origin !== null && origin !== `${url.protocol}//${host}`) ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  ) {
    throw new AppError('ORIGIN_REJECTED', 403, 'Yêu cầu không hợp lệ. Vui lòng mở lại website.');
  }
}
