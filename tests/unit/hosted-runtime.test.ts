import { describe, expect, it } from 'vitest';
import {
  assertRequestOrigin,
  runtimeMode,
  sessionCookieSecure,
  loginClientScope,
} from '../../src/lib/runtime';

const env = {
  APP_MODE: 'supabase',
  V2_LIVE_APPROVED: '1',
  RENDER: 'true',
  RENDER_SERVICE_ID: 'srv-fixture',
  V2_RENDER_SERVICE_ID: 'srv-fixture',
  RENDER_EXTERNAL_HOSTNAME: 'v2-fixture.onrender.com',
  V2_PUBLIC_ORIGIN: 'https://v2-fixture.onrender.com',
  V2_HOSTED_APPROVED: '1',
  V2_HOSTED_CLIENT_POLICY: 'global-demo',
};
const request = (method = 'POST', headers: Record<string, string> = {}) =>
  new Request('http://localhost:10000/api/admin/login', {
    method,
    headers: {
      host: 'v2-fixture.onrender.com',
      origin: env.V2_PUBLIC_ORIGIN,
      ...headers,
    },
  });
describe('Render hosted boundary (prepared, never enabled by platform detection alone)', () => {
  it('requires explicit activation and exact service binding', () => {
    expect(runtimeMode(env)).toBe('supabase');
    for (const change of [
      { V2_HOSTED_APPROVED: undefined },
      { V2_RENDER_SERVICE_ID: 'srv-other' },
      { V2_PUBLIC_ORIGIN: 'http://v2-fixture.onrender.com' },
      { V2_PUBLIC_ORIGIN: 'https://v2-fixture.onrender.com/' },
      { V2_PUBLIC_ORIGIN: 'https://v2-fixture.onrender.com:443' },
      { V2_PUBLIC_ORIGIN: 'https://user@v2-fixture.onrender.com' },
      { RENDER_EXTERNAL_HOSTNAME: 'preview.onrender.com' },
      { VERCEL: '1' },
      { V2_HOSTED_CLIENT_POLICY: 'xff' },
      { APP_MODE: 'mock', ALLOW_LOCAL_MOCK: '1' },
    ])
      expect(() => runtimeMode({ ...env, ...change })).toThrow();
  });
  it('accepts canonical Host/Origin behind a normalized internal loopback URL', () => {
    expect(() => assertRequestOrigin(request(), env)).not.toThrow();
    expect(sessionCookieSecure(request(), env)).toBe(true);
  });
  const rejectedHeaders: Record<string, string>[] = [
    { host: 'attacker.test' },
    { host: 'preview.onrender.com' },
    { host: 'v2-fixture.onrender.com:443' },
    { origin: 'null' },
    { origin: 'https://attacker.test' },
    { origin: 'https://v2-fixture.onrender.com/' },
    { 'sec-fetch-site': 'cross-site' },
    { 'sec-fetch-site': 'same-site' },
  ];
  it.each(rejectedHeaders)('rejects ambiguous or cross-origin authorities %o', (headers) => {
    expect(() => assertRequestOrigin(request('POST', headers), env)).toThrow();
  });
  it('rejects missing Origin on writes but permits same-host GET without Origin', () => {
    const post = request();
    post.headers.delete('origin');
    expect(() => assertRequestOrigin(post, env)).toThrow();
    const get = request('GET');
    get.headers.delete('origin');
    expect(() => assertRequestOrigin(get, env)).not.toThrow();
    get.headers.delete('host');
    expect(() => assertRequestOrigin(get, env)).toThrow();
  });
  it('does not use forwarded headers as authority or client identity', () => {
    const forged = request('POST', {
      host: 'attacker.test',
      'x-forwarded-host': 'v2-fixture.onrender.com',
      'x-forwarded-proto': 'https',
      'x-forwarded-for': '192.0.2.1',
    });
    expect(() => assertRequestOrigin(forged, env)).toThrow();
    expect(loginClientScope(request('POST', { 'x-forwarded-for': '192.0.2.1' }), env)).toBe(
      loginClientScope(request('POST', { 'x-forwarded-for': '203.0.113.2' }), env),
    );
    expect(loginClientScope(request(), env)).toBe('render-demo-global');
  });
  it('rejects a foreign request URL even when raw Host is forged canonical', () => {
    expect(() =>
      assertRequestOrigin(
        new Request('https://attacker.test/api/admin/login', {
          method: 'POST',
          headers: { host: 'v2-fixture.onrender.com', origin: env.V2_PUBLIC_ORIGIN },
        }),
        env,
      ),
    ).toThrow();
  });
});
