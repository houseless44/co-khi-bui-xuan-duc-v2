import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { sealSessionSecret, openSessionSecret } from '../../src/lib/session-envelope';

const keys = {
  activeVersion: 'v2',
  keys: new Map([
    ['v1', new Uint8Array(32).fill(1)],
    ['v2', new Uint8Array(32).fill(2)],
  ]),
};
const binding = { sessionDigest: 'a'.repeat(64), adminId: '746b9359-a621-4860-8900-bffda655d88a' };
const secret = {
  accessToken: 'test-access',
  refreshToken: 'test-refresh',
  csrfToken: 'test-csrf',
  expiresAt: 2_000_000_000,
};

describe('server session AEAD envelope', () => {
  it('encrypts with a fresh nonce and decrypts only the exact bound session', () => {
    const first = sealSessionSecret(keys, binding, secret);
    const second = sealSessionSecret(keys, binding, secret);
    expect(first.keyVersion).toBe('v2');
    expect(first.envelope.equals(second.envelope)).toBe(false);
    expect(first.envelope.toString()).not.toContain(secret.refreshToken);
    expect(openSessionSecret(keys, binding, first)).toEqual(secret);
    expect(() =>
      openSessionSecret(keys, { ...binding, sessionDigest: 'b'.repeat(64) }, first),
    ).toThrow();
    expect(() => openSessionSecret(keys, { ...binding, adminId: 'other-admin' }, first)).toThrow();
  });
  it('rejects tampering, missing keys, wrong key material and malformed payloads', () => {
    const sealed = sealSessionSecret(keys, binding, secret);
    const tampered = Buffer.from(sealed.envelope);
    tampered[tampered.length - 1] ^= 1;
    for (const envelope of [tampered, Buffer.alloc(3)]) {
      expect(() => openSessionSecret(keys, binding, { ...sealed, envelope })).toThrow();
    }
    expect(() =>
      openSessionSecret({ activeVersion: 'v3', keys: new Map() }, binding, sealed),
    ).toThrow();
    expect(() =>
      openSessionSecret(
        { ...keys, keys: new Map([['v2', new Uint8Array(32).fill(3)]]) },
        binding,
        sealed,
      ),
    ).toThrow();
    expect(() => sealSessionSecret(keys, binding, { ...secret, expiresAt: NaN })).toThrow();
    expect(() =>
      sealSessionSecret(
        { activeVersion: 'v2', keys: new Map([['v2', new Uint8Array(8)]]) },
        binding,
        secret,
      ),
    ).toThrow();
  });
  it('reads retained old key versions and writes only the active version', () => {
    const old = sealSessionSecret({ ...keys, activeVersion: 'v1' }, binding, secret);
    expect(openSessionSecret(keys, binding, old)).toEqual(secret);
    expect(sealSessionSecret(keys, binding, secret).keyVersion).toBe('v2');
    expect(() => openSessionSecret(keys, binding, { ...old, keyVersion: 'v2' })).toThrow();
  });
});
