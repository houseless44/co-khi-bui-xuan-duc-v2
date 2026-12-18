import { AppError } from './errors';

type Environment = Record<string, string | undefined>;
const unavailable = () =>
  new AppError('RUNTIME_UNAVAILABLE', 503, 'Môi trường dữ liệu chưa được cấu hình.');
const rejected = () =>
  new AppError('ORIGIN_REJECTED', 403, 'Yêu cầu không hợp lệ. Vui lòng mở lại website.');

/** Prepared for B3; no platform variable alone grants hosting authority.
 * Values are configured only after approval of the actual service/release.
 * No forwarding header is used as proof of identity, host or TLS. */
export function hostedOrigin(env: Environment = process.env): URL | undefined {
  if (env.V2_NGROK_APPROVED || env.V2_NGROK_ORIGIN) {
    try {
      const origin = new URL(env.V2_NGROK_ORIGIN ?? '');
      if (
        env.V2_NGROK_APPROVED !== '1' ||
        env.V2_QUICK_TUNNEL_APPROVED ||
        env.V2_QUICK_TUNNEL_ORIGIN ||
        env.RENDER ||
        env.VERCEL ||
        env.NETLIFY ||
        env.V2_HOSTED_APPROVED ||
        env.APP_MODE !== 'supabase' ||
        env.V2_LIVE_APPROVED !== '1' ||
        origin.protocol !== 'https:' ||
        origin.origin !== env.V2_NGROK_ORIGIN ||
        !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.ngrok-free\.(?:app|dev)$/.test(origin.hostname)
      )
        throw unavailable();
      return origin;
    } catch {
      throw unavailable();
    }
  }
  if (env.V2_QUICK_TUNNEL_APPROVED || env.V2_QUICK_TUNNEL_ORIGIN) {
    try {
      const origin = new URL(env.V2_QUICK_TUNNEL_ORIGIN ?? '');
      if (
        env.V2_QUICK_TUNNEL_APPROVED !== '1' ||
        env.RENDER ||
        env.VERCEL ||
        env.NETLIFY ||
        env.V2_HOSTED_APPROVED ||
        env.APP_MODE !== 'supabase' ||
        env.V2_LIVE_APPROVED !== '1' ||
        origin.protocol !== 'https:' ||
        origin.origin !== env.V2_QUICK_TUNNEL_ORIGIN ||
        !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.trycloudflare\.com$/.test(origin.hostname)
      )
        throw unavailable();
      return origin;
    } catch {
      throw unavailable();
    }
  }
  if (!env.RENDER && !env.V2_HOSTED_APPROVED) return undefined;
  try {
    const origin = new URL(env.V2_PUBLIC_ORIGIN ?? '');
    if (
      env.RENDER !== 'true' ||
      env.VERCEL ||
      env.NETLIFY ||
      env.V2_HOSTED_APPROVED !== '1' ||
      !/^srv-[a-zA-Z0-9-]+$/.test(env.RENDER_SERVICE_ID ?? '') ||
      env.V2_RENDER_SERVICE_ID !== env.RENDER_SERVICE_ID ||
      env.V2_HOSTED_CLIENT_POLICY !== 'global-demo' ||
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.onrender\.com$/.test(origin.hostname) ||
      origin.protocol !== 'https:' ||
      origin.origin !== env.V2_PUBLIC_ORIGIN ||
      origin.hostname !== env.RENDER_EXTERNAL_HOSTNAME
    )
      throw unavailable();
    return origin;
  } catch {
    throw unavailable();
  }
}

/** Activation is operator-controlled, never inferred from a URL. */
export function runtimeMode(
  env: Record<string, string | undefined> = process.env,
): 'mock' | 'supabase' {
  if (env.APP_MODE === 'mock') {
    assertLocalMode(env);
    return 'mock';
  }
  if (env.APP_MODE === 'supabase' && env.V2_LIVE_APPROVED === '1' && !env.VERCEL && !env.NETLIFY) {
    hostedOrigin(env);
    return 'supabase';
  }
  throw unavailable();
}

export function assertRequestOrigin(request: Request, env: Environment = process.env) {
  runtimeMode(env);
  const canonical = hostedOrigin(env);
  if (!canonical) return assertLocalOrigin(request);
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  const safe = ['GET', 'HEAD', 'OPTIONS'].includes(request.method);
  // Next can normalize its URL to loopback behind a TLS terminator. The raw Host
  // still must match exactly; a forged forwarded host cannot grant authority.
  const internal = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    request.headers.get('host') !== canonical.host ||
    (!internal && url.origin !== canonical.origin) ||
    (origin !== null && origin !== canonical.origin) ||
    (!safe && origin === null) ||
    (site !== null && !['same-origin', 'none'].includes(site))
  )
    throw rejected();
}

export function sessionCookieSecure(request: Request, env: Environment = process.env) {
  assertRequestOrigin(request, env);
  return Boolean(hostedOrigin(env)) || new URL(request.url).protocol === 'https:';
}

/** Conservative demo policy: one durable service-wide login budget + account budget.
 * Header spoofing cannot reset it. This is NOT a verified per-IP proxy policy;
 * selecting it for a demo requires an explicit Owner decision before B3-05. */
export function loginClientScope(request?: Request, env: Environment = process.env) {
  runtimeMode(env);
  if (!hostedOrigin(env)) return 'loopback';
  if (!request) throw rejected();
  assertRequestOrigin(request, env);
  return env.V2_NGROK_APPROVED === '1'
    ? 'ngrok-demo-global'
    : env.V2_QUICK_TUNNEL_APPROVED === '1'
      ? 'quick-tunnel-demo-global'
      : 'render-demo-global';
}

/** A mock server is deliberately unusable as a hosted production backend. */
export function assertLocalMode(env: Record<string, string | undefined> = process.env) {
  if (
    env.APP_MODE !== 'mock' ||
    env.ALLOW_LOCAL_MOCK !== '1' ||
    env.VERCEL ||
    env.NETLIFY ||
    env.RENDER ||
    env.V2_NGROK_APPROVED ||
    env.V2_NGROK_ORIGIN ||
    env.V2_QUICK_TUNNEL_APPROVED ||
    env.V2_QUICK_TUNNEL_ORIGIN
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
