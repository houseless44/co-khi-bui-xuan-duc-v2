import { describe, expect, it } from 'vitest';
import { assertLocalMode, assertLocalOrigin, runtimeMode } from '../../src/lib/runtime';

describe('local-only safety boundary', () => {
  it('requires explicit live activation without treating unknown or failed modes as mock', () => {
    expect(runtimeMode({ APP_MODE: 'mock', ALLOW_LOCAL_MOCK: '1' })).toBe('mock');
    expect(() => runtimeMode({ APP_MODE: 'supabase' })).toThrow();
    expect(runtimeMode({ APP_MODE: 'supabase', V2_LIVE_APPROVED: '1' })).toBe('supabase');
    expect(() => runtimeMode({ APP_MODE: 'live', ALLOW_LOCAL_MOCK: '1' })).toThrow();
    expect(() =>
      runtimeMode({ APP_MODE: 'supabase', V2_LIVE_APPROVED: '1', VERCEL: '1' }),
    ).toThrow();
  });
  it('fails closed without explicit local mode and on hosted environments', () => {
    expect(() => assertLocalMode({})).toThrow();
    expect(() => assertLocalMode({ APP_MODE: 'mock', ALLOW_LOCAL_MOCK: '1' })).not.toThrow();
    expect(() =>
      assertLocalMode({ APP_MODE: 'mock', ALLOW_LOCAL_MOCK: '1', VERCEL: '1' }),
    ).toThrow();
    expect(() => assertLocalMode({ APP_MODE: 'live', ALLOW_LOCAL_MOCK: '1' })).toThrow();
  });
  it('rejects cross-origin mutation and external hosts', () => {
    const request = (url: string, origin: string) =>
      new Request(url, { method: 'POST', headers: { origin } });
    expect(() =>
      assertLocalOrigin(request('http://127.0.0.1:3000/api/chat', 'http://127.0.0.1:3000')),
    ).not.toThrow();
    expect(() =>
      assertLocalOrigin(request('http://127.0.0.1:3000/api/chat', 'https://attacker.test')),
    ).toThrow();
    expect(() =>
      assertLocalOrigin(request('https://public.test/api/chat', 'https://public.test')),
    ).toThrow();
  });
  it('uses an allowlisted Host for origin checks when Next normalizes its internal URL', () => {
    const request = new Request('http://localhost:3000/api/chat', {
      method: 'POST',
      headers: { host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000' },
    });
    expect(() => assertLocalOrigin(request)).not.toThrow();
    expect(() =>
      assertLocalOrigin(
        new Request('http://localhost:3000/api/chat', { headers: { host: 'attacker.test' } }),
      ),
    ).toThrow();
  });
});
