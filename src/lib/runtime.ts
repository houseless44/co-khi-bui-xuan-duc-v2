import { AppError } from './errors';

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
