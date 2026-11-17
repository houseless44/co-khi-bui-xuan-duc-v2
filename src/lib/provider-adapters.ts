import 'server-only';
import { AppError } from './errors';

/** Narrow structural contracts compatible with the pinned Supabase SDK.
 * No client construction, environment reads, network activation or browser DTOs here.
 */
export interface AuthProvider {
  signInWithPassword(credentials: { email: string; password: string }): PromiseLike<{
    data: { session: { access_token: string; refresh_token: string; expires_at?: number } | null };
    error: unknown;
  }>;
  getUser(jwt: string): PromiseLike<{
    data: { user: { id: string } | null };
    error: unknown;
  }>;
  signOut(options: { scope: 'local' }): PromiseLike<{ error: unknown }>;
}

export interface StorageProvider {
  from(bucket: string): {
    upload(
      path: string,
      body: Uint8Array,
      options: {
        contentType: string;
        cacheControl: string;
        upsert: false;
      },
    ): PromiseLike<{ data: { path: string } | null; error: unknown }>;
    download(path: string): PromiseLike<{ data: Blob | null; error: unknown }>;
  };
}

/** SECRET server material: caller must encrypt/persist it, never serialize into HTTP. */
export interface VerifiedProviderSession {
  subject: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

const authUnavailable = () =>
  new AppError('AUTH_UNAVAILABLE', 503, 'Không thể xác minh đăng nhập lúc này.');
const invalidCredentials = () =>
  new AppError('INVALID_CREDENTIALS', 401, 'Thông tin đăng nhập không hợp lệ.');

/** One isolated SDK auth client per login attempt; never share its mutable session between requests.
 * Source: https://supabase.com/docs/reference/javascript/auth-getuser
 */
export class PasswordAuthAdapter {
  private attempted = false;

  constructor(
    private readonly provider: AuthProvider,
    private readonly designatedSubject: string,
    private readonly nowSeconds: () => number = () => Math.floor(Date.now() / 1000),
  ) {
    if (
      !designatedSubject ||
      designatedSubject.trim() !== designatedSubject ||
      designatedSubject.length > 200
    )
      throw authUnavailable();
  }

  async verifyPassword(credentials: {
    email: string;
    password: string;
  }): Promise<VerifiedProviderSession> {
    if (
      !credentials.email ||
      credentials.email.length > 254 ||
      !credentials.password ||
      credentials.password.length > 256
    )
      throw new AppError('VALIDATION_ERROR', 422, 'Kiểm tra lại thông tin đăng nhập.');
    if (this.attempted) throw authUnavailable();
    this.attempted = true;
    let response: Awaited<ReturnType<AuthProvider['signInWithPassword']>>;
    try {
      response = await this.provider.signInWithPassword(credentials);
    } catch {
      throw authUnavailable();
    }
    if (response.error) throw invalidCredentials();
    const session = response.data.session;
    let accepted = false;
    try {
      if (
        !session ||
        !session.access_token ||
        session.access_token.length > 16384 ||
        !session.refresh_token ||
        session.refresh_token.length > 4096 ||
        !Number.isSafeInteger(session.expires_at) ||
        session.expires_at! <= this.nowSeconds()
      )
        throw authUnavailable();
      let identity: Awaited<ReturnType<AuthProvider['getUser']>>;
      try {
        identity = await this.provider.getUser(session.access_token);
      } catch {
        throw authUnavailable();
      }
      if (identity.error || identity.data.user?.id !== this.designatedSubject)
        throw invalidCredentials();
      accepted = true;
      return {
        subject: identity.data.user.id,
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        expiresAt: session.expires_at!,
      };
    } finally {
      if (!accepted) {
        // A rejected identity must not leave a usable SDK session. Cleanup failure
        // does not turn denial into success or expose a provider response.
        try {
          await this.signOutLocal();
        } catch {
          /* Caller still receives denial. */
        }
      }
    }
  }

  /** Only this isolated provider session; default SDK global signout is forbidden here. */
  async signOutLocal(): Promise<void> {
    try {
      const result = await this.provider.signOut({ scope: 'local' });
      if (result.error) throw authUnavailable();
    } catch {
      throw authUnavailable();
    }
  }
}

const maxBytes = 2 * 1024 * 1024;
const idPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const mediaUnavailable = () =>
  new AppError('MEDIA_UNAVAILABLE', 503, 'Không thể truy cập ảnh lúc này.');

/** Provider I/O only: caller must check permission/publication, normalize image and finalize DB separately.
 * Source: https://supabase.com/docs/reference/javascript/storage-from-upload
 * Private download uses the injected client's authenticated authority, never a public/signed URL.
 */
export class PrivateMediaAdapter {
  constructor(
    private readonly provider: StorageProvider,
    private readonly bucket: string,
  ) {
    if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) throw mediaUnavailable();
  }

  private objectKey(id: string) {
    if (!idPattern.test(id)) throw new AppError('INVALID_IMAGE', 422, 'Mã ảnh không hợp lệ.');
    return `v2/${id}.webp`;
  }

  async uploadNormalized(id: string, bytes: Uint8Array): Promise<{ objectKey: string }> {
    const objectKey = this.objectKey(id);
    if (!bytes.byteLength) throw new AppError('INVALID_IMAGE', 422, 'Ảnh không hợp lệ.');
    if (bytes.byteLength > maxBytes)
      throw new AppError('IMAGE_TOO_LARGE', 413, 'Ảnh tối đa 2 MiB.');
    try {
      const result = await this.provider.from(this.bucket).upload(objectKey, bytes, {
        contentType: 'image/webp',
        cacheControl: '0',
        upsert: false,
      });
      if (result.error || result.data?.path !== objectKey) throw mediaUnavailable();
      return { objectKey };
    } catch {
      // An upload timeout can mean the object exists: caller reconciles; never retry or overwrite here.
      throw mediaUnavailable();
    }
  }

  async download(id: string): Promise<Blob> {
    const objectKey = this.objectKey(id);
    try {
      const result = await this.provider.from(this.bucket).download(objectKey);
      if (
        result.error ||
        !result.data ||
        result.data.type !== 'image/webp' ||
        result.data.size === 0 ||
        result.data.size > maxBytes
      )
        throw mediaUnavailable();
      return result.data;
    } catch {
      throw mediaUnavailable();
    }
  }
}
