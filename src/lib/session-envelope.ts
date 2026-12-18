import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { AppError } from './errors';

export interface SessionKeyring {
  activeVersion: string;
  keys: ReadonlyMap<string, Uint8Array>;
}
export interface SessionBinding {
  sessionDigest: string;
  adminId: string;
}
export interface SessionEnvelope {
  envelope: Uint8Array;
  keyVersion: string;
}
const secretSchema = z
  .object({
    accessToken: z.string().min(1).max(16384),
    refreshToken: z.string().min(1).max(4096),
    csrfToken: z.string().min(1).max(128),
    expiresAt: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  })
  .strict();
export type SessionSecret = z.infer<typeof secretSchema>;
const unavailable = () =>
  new AppError('AUTH_UNAVAILABLE', 503, 'Không thể xác minh phiên lúc này.');

function material(keyring: SessionKeyring, binding: SessionBinding, version: string) {
  const key = keyring.keys.get(version);
  if (
    !/^[A-Za-z0-9_-]{1,80}$/.test(version) ||
    !key ||
    key.byteLength !== 32 ||
    !/^[a-f0-9]{64}$/.test(binding.sessionDigest) ||
    !binding.adminId ||
    binding.adminId.length > 200
  )
    throw unavailable();
  return {
    key,
    aad: Buffer.from(
      JSON.stringify(['v2-session-envelope', 1, version, binding.sessionDigest, binding.adminId]),
    ),
  };
}

/** Versioned AES-256-GCM, random 96-bit nonce; session/identity/version bound as AAD.
 * Keys stay caller-owned, outside database and browser. No env or key persistence.
 */
export function sealSessionSecret(
  keyring: SessionKeyring,
  binding: SessionBinding,
  input: SessionSecret,
) {
  try {
    const secret = secretSchema.parse(input);
    const { key, aad } = material(keyring, binding, keyring.activeVersion);
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(aad);
    const ciphertext = Buffer.concat([
      cipher.update(JSON.stringify(secret), 'utf8'),
      cipher.final(),
    ]);
    return {
      envelope: Buffer.concat([Buffer.from([1]), nonce, cipher.getAuthTag(), ciphertext]),
      keyVersion: keyring.activeVersion,
    };
  } catch {
    throw unavailable();
  }
}

export function openSessionSecret(
  keyring: SessionKeyring,
  binding: SessionBinding,
  sealed: SessionEnvelope,
): SessionSecret {
  try {
    const bytes = Buffer.from(sealed.envelope);
    if (bytes.length < 30 || bytes.length > 32768 || bytes[0] !== 1) throw unavailable();
    const { key, aad } = material(keyring, binding, sealed.keyVersion);
    const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(1, 13));
    decipher.setAAD(aad);
    decipher.setAuthTag(bytes.subarray(13, 29));
    const plaintext = Buffer.concat([decipher.update(bytes.subarray(29)), decipher.final()]);
    return secretSchema.parse(JSON.parse(plaintext.toString('utf8')));
  } catch {
    throw unavailable();
  }
}
