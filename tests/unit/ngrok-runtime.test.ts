import { expect, it } from 'vitest';
import {
  assertRequestOrigin,
  hostedOrigin,
  loginClientScope,
  runtimeMode,
  sessionCookieSecure,
} from '../../src/lib/runtime';
const env = {
  APP_MODE: 'supabase',
  V2_LIVE_APPROVED: '1',
  V2_NGROK_APPROVED: '1',
  V2_NGROK_ORIGIN: 'https://fixture.ngrok-free.app',
};
const request = (headers: Record<string, string> = {}, method = 'POST') =>
  new Request('http://localhost:3102/api/contact-requests', {
    method,
    headers: { host: 'fixture.ngrok-free.app', origin: env.V2_NGROK_ORIGIN, ...headers },
  });
it('pins the exact approved ngrok HTTPS hostname, Secure cookies and global login budget', () => {
  expect(hostedOrigin(env)?.origin).toBe(env.V2_NGROK_ORIGIN);
  expect(sessionCookieSecure(request(), env)).toBe(true);
  expect(loginClientScope(request(), env)).toBe('ngrok-demo-global');
  expect(hostedOrigin({ ...env, V2_NGROK_ORIGIN: 'https://fixture.ngrok-free.dev' })?.host).toBe(
    'fixture.ngrok-free.dev',
  );
});
it('fails closed for wildcard, partial, mixed, mock and malformed activation', () => {
  for (const change of [
    { V2_NGROK_APPROVED: undefined },
    { V2_NGROK_ORIGIN: undefined },
    { V2_QUICK_TUNNEL_APPROVED: '1' },
    { V2_QUICK_TUNNEL_ORIGIN: 'https://fixture.trycloudflare.com' },
    { RENDER: 'true' },
    { V2_HOSTED_APPROVED: '1' },
    { APP_MODE: 'mock', ALLOW_LOCAL_MOCK: '1' },
    ...[
      'https://*.ngrok-free.app',
      'http://fixture.ngrok-free.app',
      'https://fixture.ngrok-free.app/',
      'https://fixture.ngrok-free.app:443',
      'https://user@fixture.ngrok-free.app',
      'https://fixture.ngrok-free.app.evil.test',
      'https://a.b.ngrok-free.app',
      'https://attacker.test',
    ].map((V2_NGROK_ORIGIN) => ({ V2_NGROK_ORIGIN })),
  ])
    expect(() => runtimeMode({ ...env, ...change })).toThrow();
});
it('rejects sibling domains, cross-origin writes and spoofed proxy authority', () => {
  const attacks: Record<string, string>[] = [
    { host: 'other.ngrok-free.app' },
    { origin: 'https://other.ngrok-free.app' },
    { origin: 'null' },
    { 'sec-fetch-site': 'cross-site' },
    {
      host: 'localhost:3102',
      'x-forwarded-host': 'fixture.ngrok-free.app',
      'x-forwarded-proto': 'https',
    },
  ];
  for (const headers of attacks) expect(() => assertRequestOrigin(request(headers), env)).toThrow();
  const missing = request();
  missing.headers.delete('origin');
  expect(() => assertRequestOrigin(missing, env)).toThrow();
  const get = request({}, 'GET');
  get.headers.delete('origin');
  expect(() => assertRequestOrigin(get, env)).not.toThrow();
  expect(loginClientScope(request({ 'x-forwarded-for': '192.0.2.1' }), env)).toBe(
    loginClientScope(request({ 'x-forwarded-for': '203.0.113.1' }), env),
  );
});
