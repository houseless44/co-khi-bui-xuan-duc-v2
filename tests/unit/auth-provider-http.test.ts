import { createHash } from 'node:crypto';
import { expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { createAuthProviderHttp } from '../../src/lib/auth-provider-http';
const ref = 'abcdefghijklmnopqrst';
const subject = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const base = {
  url: `https://${ref}.supabase.co`,
  fingerprint: createHash('sha256').update(ref).digest('hex').slice(0, 16),
  publishableKey: 'sb_publishable_fixture_only_key',
  designatedSubject: subject,
};
const session = {
  access_token: 'synthetic-access',
  refresh_token: 'synthetic-refresh',
  expires_in: 3600,
  token_type: 'bearer',
};
it('verifies provider identity after password grant and exposes only server credentials', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ ...session, user: { id: 'untrusted-body-id' }, secret: 'extra' }),
    )
    .mockResolvedValueOnce(Response.json({ id: subject, email: 'private' }));
  const provider = createAuthProviderHttp({ ...base, fetcher, nowSeconds: () => 1000 });
  expect(
    await provider.password({ email: 'admin@example.test', password: 'synthetic-password' }),
  ).toEqual({
    subject,
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: 4600,
  });
  expect(fetcher.mock.calls[0][0]).toBe(`${base.url}/auth/v1/token?grant_type=password`);
  expect(fetcher.mock.calls[1][0]).toBe(`${base.url}/auth/v1/user`);
  expect(fetcher.mock.calls[1][1]).toMatchObject({
    cache: 'no-store',
    redirect: 'error',
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
});
it('never retries refresh on uncertain transport and keeps provider errors private', async () => {
  const fetcher = vi.fn().mockRejectedValue(new Error('secret provider detail'));
  await expect(
    createAuthProviderHttp({ ...base, fetcher }).refresh('synthetic-refresh'),
  ).rejects.toMatchObject({ code: 'AUTH_UNAVAILABLE', status: 503 });
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('rejects another subject even if token grant reports a valid session', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json(session))
    .mockResolvedValueOnce(Response.json({ id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  await expect(
    createAuthProviderHttp({ ...base, fetcher }).refresh('synthetic-refresh'),
  ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  expect(fetcher.mock.calls[2][0]).toBe(`${base.url}/auth/v1/logout?scope=local`);
});
it('only signs out the supplied provider session, without global logout or setSession refresh', async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  await createAuthProviderHttp({ ...base, fetcher }).signOutLocal('synthetic-access');
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher.mock.calls[0]).toMatchObject([
    `${base.url}/auth/v1/logout?scope=local`,
    { method: 'POST', headers: { Authorization: 'Bearer synthetic-access' } },
  ]);
});
it('rejects configuration drift, oversized responses, invalid credentials and malformed expiry', async () => {
  expect(() => createAuthProviderHttp({ ...base, fingerprint: '0'.repeat(16) })).toThrow();
  expect(() =>
    createAuthProviderHttp({ ...base, publishableKey: 'sb_secret_forbidden' }),
  ).toThrow();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response('x'.repeat(65537)))
    .mockResolvedValueOnce(new Response(null, { status: 400 }))
    .mockResolvedValueOnce(Response.json({ ...session, expires_in: 0 }));
  const p = createAuthProviderHttp({ ...base, fetcher });
  await expect(p.password({ email: 'a@example.test', password: 'fixture' })).rejects.toMatchObject({
    code: 'AUTH_UNAVAILABLE',
  });
  await expect(p.password({ email: 'a@example.test', password: 'fixture' })).rejects.toMatchObject({
    code: 'INVALID_CREDENTIALS',
  });
  await expect(p.password({ email: 'a@example.test', password: 'fixture' })).rejects.toMatchObject({
    code: 'AUTH_UNAVAILABLE',
  });
});
