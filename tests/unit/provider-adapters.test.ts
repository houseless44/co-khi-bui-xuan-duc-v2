import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
vi.mock('server-only', () => ({}));
import {
  PasswordAuthAdapter,
  PrivateMediaAdapter,
  type AuthProvider,
  type StorageProvider,
} from '../../src/lib/provider-adapters';

const subject = '746b9359-a621-4860-8900-bffda655d88a';
const asset = '40317cb9-05de-40da-9c45-54814b102e91';
const credentials = { email: 'admin@example.invalid', password: 'test-only-password' };
const providerSession = {
  access_token: 'test-only-access',
  refresh_token: 'test-only-refresh',
  expires_at: 2_000_000_000,
};

function authProvider() {
  return {
    signInWithPassword: vi.fn(async () => ({ data: { session: providerSession }, error: null })),
    getUser: vi.fn<AuthProvider['getUser']>(async () => ({
      data: { user: { id: subject } },
      error: null,
    })),
    signOut: vi.fn<AuthProvider['signOut']>(async () => ({ error: null })),
  };
}

function storageProvider() {
  const api = {
    upload: vi.fn<ReturnType<StorageProvider['from']>['upload']>(async (key) => ({
      data: { path: key },
      error: null,
    })),
    download: vi.fn<ReturnType<StorageProvider['from']>['download']>(async () => ({
      data: new Blob(['normalized-image'], { type: 'image/webp' }),
      error: null,
    })),
  };
  return { api, storage: { from: vi.fn<StorageProvider['from']>(() => api) } };
}

describe('injected Supabase provider boundary (no network)', () => {
  it('is structurally compatible with the pinned SDK methods', () => {
    expectTypeOf<SupabaseClient['auth']>().toExtend<AuthProvider>();
    expectTypeOf<SupabaseClient['storage']>().toExtend<StorageProvider>();
  });

  it('verifies access token with the provider before returning server credentials', async () => {
    const api = authProvider();
    const adapter = new PasswordAuthAdapter(api, subject);
    await expect(adapter.verifyPassword(credentials)).resolves.toEqual({
      subject,
      accessToken: providerSession.access_token,
      refreshToken: providerSession.refresh_token,
      expiresAt: providerSession.expires_at,
    });
    expect(api.getUser).toHaveBeenCalledExactlyOnceWith(providerSession.access_token);
  });

  it('rejects another verified subject and signs out only that provider session', async () => {
    const api = authProvider();
    api.getUser.mockResolvedValue({ data: { user: { id: 'another-subject' } }, error: null });
    const adapter = new PasswordAuthAdapter(api, subject);
    await expect(adapter.verifyPassword(credentials)).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
      status: 401,
    });
    expect(api.signOut).toHaveBeenCalledExactlyOnceWith({ scope: 'local' });
  });

  it('never trusts login payload identity when getUser fails', async () => {
    const api = authProvider();
    api.getUser.mockRejectedValue(new Error('sensitive-provider-detail'));
    await expect(
      new PasswordAuthAdapter(api, subject).verifyPassword(credentials),
    ).rejects.toMatchObject({ code: 'AUTH_UNAVAILABLE', status: 503 });
    expect(api.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('contains provider exception details and does not verify a failed login', async () => {
    const api = authProvider();
    api.signInWithPassword.mockRejectedValue(new Error('test-only-secret-do-not-return'));
    const error = await new PasswordAuthAdapter(api, subject)
      .verifyPassword(credentials)
      .catch((value: unknown) => value);
    expect(error).toMatchObject({ code: 'AUTH_UNAVAILABLE', status: 503 });
    expect(String(error)).not.toContain('test-only-secret');
    expect(api.getUser).not.toHaveBeenCalled();
  });

  it('fails closed for returned provider errors, missing/expired credentials and failed cleanup', async () => {
    const failed: AuthProvider = {
      ...authProvider(),
      signInWithPassword: async () => ({ data: { session: null }, error: { message: 'private' } }),
    };
    await expect(
      new PasswordAuthAdapter(failed, subject).verifyPassword(credentials),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });
    for (const session of [
      null,
      { ...providerSession, expires_at: 1 },
      { ...providerSession, refresh_token: '' },
    ]) {
      const api = authProvider();
      const provider: AuthProvider = {
        ...api,
        signInWithPassword: async () => ({ data: { session }, error: null }),
        signOut: async () => ({ error: { message: 'cleanup-private' } }),
      };
      await expect(
        new PasswordAuthAdapter(provider, subject).verifyPassword(credentials),
      ).rejects.toMatchObject({ code: 'AUTH_UNAVAILABLE', status: 503 });
      expect(api.getUser).not.toHaveBeenCalled();
    }
  });

  it('rejects getUser returned error even if a designated id is present', async () => {
    const provider: AuthProvider = {
      ...authProvider(),
      getUser: async () => ({ data: { user: { id: subject } }, error: { message: 'private' } }),
    };
    await expect(
      new PasswordAuthAdapter(provider, subject).verifyPassword(credentials),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });
  });

  it('does not let concurrent attempts share an SDK mutable identity', async () => {
    const api = authProvider();
    const adapter = new PasswordAuthAdapter(api, subject);
    const first = adapter.verifyPassword(credentials);
    await expect(adapter.verifyPassword(credentials)).rejects.toMatchObject({
      code: 'AUTH_UNAVAILABLE',
    });
    await expect(first).resolves.toMatchObject({ subject });
    expect(api.signInWithPassword).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid inputs before touching a provider and never globally signs out', async () => {
    const api = authProvider();
    const adapter = new PasswordAuthAdapter(api, subject);
    await expect(adapter.verifyPassword({ ...credentials, password: '' })).rejects.toMatchObject({
      status: 422,
    });
    expect(api.signInWithPassword).not.toHaveBeenCalled();
    await adapter.signOutLocal();
    expect(api.signOut).toHaveBeenCalledExactlyOnceWith({ scope: 'local' });
  });

  it('uploads a normalized immutable key in only the configured bucket without upsert', async () => {
    const { api, storage } = storageProvider();
    const bytes = new Uint8Array([1, 2, 3]);
    const adapter = new PrivateMediaAdapter(storage, 'v2-test-media');
    await expect(adapter.uploadNormalized(asset, bytes)).resolves.toEqual({
      objectKey: `v2/${asset}.webp`,
    });
    expect(storage.from).toHaveBeenCalledExactlyOnceWith('v2-test-media');
    expect(api.upload).toHaveBeenCalledExactlyOnceWith(`v2/${asset}.webp`, bytes, {
      contentType: 'image/webp',
      cacheControl: '0',
      upsert: false,
    });
  });

  it('uses authenticated download, never emits a public or signed provider URL', async () => {
    const { api, storage } = storageProvider();
    const image = await new PrivateMediaAdapter(storage, 'v2-test-media').download(asset);
    expect(await image.text()).toBe('normalized-image');
    expect(api.download).toHaveBeenCalledExactlyOnceWith(`v2/${asset}.webp`);
  });

  it('rejects URL/path traversal, empty or excessive upload before provider access', async () => {
    const { storage } = storageProvider();
    const adapter = new PrivateMediaAdapter(storage, 'v2-test-media');
    for (const invalid of ['../private', `${asset}/other`, `https://example.invalid/${asset}`]) {
      await expect(adapter.download(invalid)).rejects.toMatchObject({ status: 422 });
    }
    await expect(adapter.uploadNormalized(asset, new Uint8Array())).rejects.toMatchObject({
      status: 422,
    });
    await expect(
      adapter.uploadNormalized(asset, new Uint8Array(2 * 1024 * 1024 + 1)),
    ).rejects.toMatchObject({ status: 413 });
    expect(storage.from).not.toHaveBeenCalled();
  });

  it('does not retry failed uploads or pass provider error details to public errors', async () => {
    const { api, storage } = storageProvider();
    api.upload.mockRejectedValue(new Error('provider-secret'));
    const error = await new PrivateMediaAdapter(storage, 'v2-test-media')
      .uploadNormalized(asset, new Uint8Array([1]))
      .catch((value: unknown) => value);
    expect(error).toMatchObject({ code: 'MEDIA_UNAVAILABLE', status: 503 });
    expect(String(error)).not.toContain('provider-secret');
    expect(api.upload).toHaveBeenCalledTimes(1);
  });

  it('rejects wrong upload receipts, returned provider errors and invalid downloaded types', async () => {
    const { api, storage } = storageProvider();
    api.upload.mockResolvedValue({ data: { path: 'other-key' }, error: null });
    const adapter = new PrivateMediaAdapter(storage, 'v2-test-media');
    await expect(adapter.uploadNormalized(asset, new Uint8Array([1]))).rejects.toMatchObject({
      code: 'MEDIA_UNAVAILABLE',
    });
    api.download.mockResolvedValue({ data: new Blob(['bad'], { type: 'text/html' }), error: null });
    await expect(adapter.download(asset)).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
    const denied: StorageProvider = {
      from: () => ({
        upload: async () => ({ data: null, error: { message: 'provider-private' } }),
        download: async () => ({ data: null, error: { message: 'provider-private' } }),
      }),
    };
    await expect(
      new PrivateMediaAdapter(denied, 'v2-test-media').download(asset),
    ).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
    await expect(
      new PrivateMediaAdapter(denied, 'v2-test-media').uploadNormalized(asset, new Uint8Array([1])),
    ).rejects.toMatchObject({ code: 'MEDIA_UNAVAILABLE' });
  });
});
