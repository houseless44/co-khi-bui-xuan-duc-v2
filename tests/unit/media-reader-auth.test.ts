import { expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { createMediaReaderAuth } from '../../src/lib/media-reader-auth';
it('coalesces parallel login, caches unexpired access and reauthenticates after restart/expiry', async () => {
  let now = 100;
  const password = vi
    .fn()
    .mockResolvedValue({ accessToken: 'first', refreshToken: 'never-stored', expiresAt: 1000 });
  const config = {
    provider: { password },
    email: 'reader@example.test',
    password: 'synthetic-reader-password',
    now: () => now,
  };
  const access = createMediaReaderAuth(config);
  expect(await Promise.all([access(), access()])).toEqual(['first', 'first']);
  expect(password).toHaveBeenCalledTimes(1);
  await access();
  expect(password).toHaveBeenCalledTimes(1);
  now = 950;
  password.mockResolvedValue({ accessToken: 'second', expiresAt: 2000 });
  expect(await access()).toBe('second');
  await createMediaReaderAuth(config)();
  expect(password).toHaveBeenCalledTimes(3);
});
it('rejects expired/provider failures without returning stale or elevated fallback tokens', async () => {
  const password = vi.fn().mockRejectedValue(new Error('private provider detail'));
  const access = createMediaReaderAuth({
    provider: { password },
    email: 'reader@example.test',
    password: 'synthetic-reader-password',
    now: () => 100,
  });
  await expect(access()).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE', status: 503 });
  password.mockResolvedValue({ accessToken: 'expired', expiresAt: 110 });
  await expect(access()).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
});
