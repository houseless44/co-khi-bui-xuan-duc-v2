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
  V2_QUICK_TUNNEL_APPROVED: '1',
  V2_QUICK_TUNNEL_ORIGIN: 'https://demo-fixture.trycloudflare.com',
};
const request = (headers: Record<string, string> = {}, method = 'POST') =>
  new Request('http://localhost:3102/api/admin/login', {
    method,
    headers: {
      host: 'demo-fixture.trycloudflare.com',
      origin: env.V2_QUICK_TUNNEL_ORIGIN,
      ...headers,
    },
  });
it('pins one approved HTTPS Quick Tunnel and enables secure cookies and a global login scope', () => {
  expect(runtimeMode(env)).toBe('supabase');
  expect(hostedOrigin(env)?.origin).toBe(env.V2_QUICK_TUNNEL_ORIGIN);
  expect(() => assertRequestOrigin(request(), env)).not.toThrow();
  expect(sessionCookieSecure(request(), env)).toBe(true);
  expect(loginClientScope(request(), env)).toBe('quick-tunnel-demo-global');
});
it('fails closed for partial activation, other hosting, credentials, ports, paths and non-HTTPS origins', () => {
  for (const change of [
    { V2_QUICK_TUNNEL_APPROVED: undefined },
    { V2_QUICK_TUNNEL_ORIGIN: undefined },
    { RENDER: 'true' },
    { V2_HOSTED_APPROVED: '1' },
    { APP_MODE: 'mock', ALLOW_LOCAL_MOCK: '1' },
    ...[
      'http://demo-fixture.trycloudflare.com',
      'https://demo-fixture.trycloudflare.com/',
      'https://demo-fixture.trycloudflare.com:443',
      'https://user@demo-fixture.trycloudflare.com',
      'https://attacker.test',
      'https://a.b.trycloudflare.com',
    ].map((V2_QUICK_TUNNEL_ORIGIN) => ({ V2_QUICK_TUNNEL_ORIGIN })),
  ])
    expect(() => runtimeMode({ ...env, ...change })).toThrow();
});
it('rejects foreign hosts, missing/write origins and forged forwarding headers', () => {
  const attacks: Record<string, string>[] = [
    { host: 'other.trycloudflare.com' },
    { origin: 'null' },
    { origin: 'https://attacker.test' },
    { 'sec-fetch-site': 'cross-site' },
    {
      host: 'attacker.test',
      'x-forwarded-host': 'demo-fixture.trycloudflare.com',
      'x-forwarded-proto': 'https',
    },
  ];
  for (const headers of attacks) expect(() => assertRequestOrigin(request(headers), env)).toThrow();
  const noOrigin = request();
  noOrigin.headers.delete('origin');
  expect(() => assertRequestOrigin(noOrigin, env)).toThrow();
  const get = request({}, 'GET');
  get.headers.delete('origin');
  expect(() => assertRequestOrigin(get, env)).not.toThrow();
});
