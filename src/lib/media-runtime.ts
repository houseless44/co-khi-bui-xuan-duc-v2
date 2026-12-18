import 'server-only';
import { getDatabaseRuntime, requiredRuntimeSetting } from './database-runtime';
import { verifyAdmin, withAdminProviderToken } from './auth-runtime';
import { createPrivateStorageReader } from './storage-http-reader';
import { createPrivateStorageWriter } from './storage-http-writer';
import { createLiveMediaService } from './live-media-service';
import { withRuntimeConnection } from './postgres-runtime';
import { AppError } from './errors';
import { createAuthProviderHttp } from './auth-provider-http';
import { createMediaReaderAuth } from './media-reader-auth';

let readerAccess: ReturnType<typeof createMediaReaderAuth> | undefined;
/** Reader is an explicitly provisioned dedicated authenticated identity.
 * No service key, browser token, or admin fallback. */
export function getLiveMediaService() {
  const database = getDatabaseRuntime();
  const config = {
    url: requiredRuntimeSetting('V2_SUPABASE_URL'),
    fingerprint: requiredRuntimeSetting('V2_TARGET_FINGERPRINT'),
    publishableKey: requiredRuntimeSetting('V2_SUPABASE_PUBLISHABLE_KEY'),
  };
  const readerSubject = requiredRuntimeSetting('V2_MEDIA_READER_SUBJECT');
  if (readerSubject === requiredRuntimeSetting('V2_ADMIN_SUBJECT'))
    throw new AppError('MEDIA_UNAVAILABLE', 503, 'Danh tính đọc ảnh chưa được cấu hình.');
  readerAccess ??= createMediaReaderAuth({
    provider: createAuthProviderHttp({ ...config, designatedSubject: readerSubject }),
    email: requiredRuntimeSetting('V2_MEDIA_READER_EMAIL'),
    password: requiredRuntimeSetting('V2_MEDIA_READER_PASSWORD'),
  });
  const publicReader = createPrivateStorageReader({
    ...config,
    readerSubject,
    getAccessToken: readerAccess,
  });
  return createLiveMediaService({
    dal: database.dal,
    bucket: requiredRuntimeSetting('V2_MEDIA_BUCKET'),
    publicReader,
    authorizeAdmin: async (context) => {
      await verifyAdmin(context.token, context.csrfToken || undefined);
    },
    adminStorage: (context, operation) =>
      withAdminProviderToken(context.token, async (accessToken, subject) => {
        const getAccessToken = async () => accessToken;
        return operation({
          write: createPrivateStorageWriter({ ...config, adminSubject: subject, getAccessToken }),
          read: createPrivateStorageReader({ ...config, readerSubject: subject, getAccessToken }),
        });
      }),
    articleMediaIsPublic: (id) =>
      withRuntimeConnection(
        database.publicAuthority.pool,
        {
          role: database.publicAuthority.role,
          ownerRole: 'v2_schema_owner',
          additionalForbiddenRoles: ['v2_operation_owner'],
        },
        async (client) => {
          const result = await client.query('SELECT v2.article_public_media($1::uuid) AS allowed', [
            id,
          ]);
          if (result.rows.length !== 1 || typeof result.rows[0].allowed !== 'boolean')
            throw new AppError('MEDIA_UNAVAILABLE', 503, 'Không thể xác minh ảnh lúc này.');
          return result.rows[0].allowed;
        },
      ),
  });
}
