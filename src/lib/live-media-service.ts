import 'server-only';
import { AppError } from './errors';
import { normalizeImage } from './media';
import { verifyMediaUpload, type VerifiedMediaUpload } from './media-finalize';
import {
  privateStorageIdentity,
  streamPrivateMedia,
  type StorageObjectReader,
} from './storage-stream';
import type { StorageObjectWriter } from './storage-http-writer';

type Context = { token: string; csrfToken: string };
/** No environment/network/database on construction. Main runtime supplies reviewed,
 * role-bound DAL and provider adapters. No local fallback when any dependency fails.
 */
export function createLiveMediaService(dependencies: {
  dal: {
    initMedia(
      context: Context,
      mime: string,
    ): Promise<{ id: string; bucket: string; objectKey: string; version: number }>;
    finalizeMedia(
      context: Context,
      receipt: VerifiedMediaUpload,
    ): Promise<{ id: string; version: number }>;
    mediaIsPublic(id: string): Promise<boolean>;
  };
  authorizeAdmin: (context: Context) => Promise<void>;
  /** Callback must revalidate the durable admin session and retain JWT server-side. */
  adminStorage: <T>(
    context: Context,
    operation: (storage: { write: StorageObjectWriter; read: StorageObjectReader }) => Promise<T>,
  ) => Promise<T>;
  publicReader: StorageObjectReader;
  bucket: string;
  articleMediaIsPublic?: (id: string) => Promise<boolean>;
}) {
  return {
    async upload(context: Context, sourceBytes: Buffer, mime: string) {
      await dependencies.authorizeAdmin(context);
      const source = Buffer.from(sourceBytes);
      const image = await normalizeImage(source, mime);
      const asset = await dependencies.dal.initMedia(context, mime);
      const identity = privateStorageIdentity(dependencies.bucket, asset.id);
      if (
        asset.bucket !== identity.bucket ||
        asset.objectKey !== identity.objectKey ||
        asset.version !== 1
      )
        throw new AppError('MEDIA_UNAVAILABLE', 503, 'Lưu trữ ảnh chưa sẵn sàng.');
      await dependencies.adminStorage(context, async (storage) => {
        await storage.write(identity, image.bytes, AbortSignal.timeout(15_000));
        // Read initiated object with admin credentials, not the publication-only reader.
        const receipt = await verifyMediaUpload(
          {
            id: asset.id,
            bucket: asset.bucket,
            version: asset.version,
            sourceBytes: source,
            sourceMime: mime,
          },
          storage.read,
        );
        await dependencies.dal.finalizeMedia(context, receipt);
      });
      return {
        id: asset.id,
        url: `/api/media/${asset.id}`,
        width: image.width,
        height: image.height,
      };
    },
    async read(id: string, admin?: Context) {
      privateStorageIdentity(dependencies.bucket, id);
      if (
        (await dependencies.dal.mediaIsPublic(id)) ||
        (await dependencies.articleMediaIsPublic?.(id))
      ) {
        return streamPrivateMedia(id, {
          bucket: dependencies.bucket,
          authorize: async () => {},
          fetchObject: dependencies.publicReader,
        });
      }
      if (!admin) throw new AppError('NOT_FOUND', 404, 'Không tìm thấy ảnh.');
      await dependencies.authorizeAdmin(admin);
      return dependencies.adminStorage(admin, (storage) =>
        streamPrivateMedia(id, {
          bucket: dependencies.bucket,
          authorize: async () => {},
          fetchObject: storage.read,
        }),
      );
    },
  };
}
