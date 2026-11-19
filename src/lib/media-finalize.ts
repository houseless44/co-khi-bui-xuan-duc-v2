import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import sharp from 'sharp';
import { AppError } from './errors';
import { normalizeImage } from './media';
import type { TransactionClient } from './postgres-transactions';
import {
  maxStorageImageBytes,
  privateStorageIdentity,
  streamPrivateMedia,
  type StorageObjectReader,
} from './storage-stream';

export interface VerifiedMediaUpload {
  readonly assetId: string;
}
interface UploadFacts {
  id: string;
  bucket: string;
  objectKey: string;
  version: number;
  sourceMime: string;
  sourceBytes: number;
  sourceWidth: number;
  sourceHeight: number;
  normalizedBytes: number;
  normalizedWidth: number;
  normalizedHeight: number;
  sha256: Buffer;
  verifiedAt: number;
}
// A structural type/assertion/JSON clone is insufficient: only successful verification
// can create a receipt. Facts never leave this server-only local preparation boundary.
// Next can load separate route module instances while the process-wide DAL survives.
// Share provenance within that server process; JSON copies still cannot become keys.
const receiptState = globalThis as typeof globalThis & {
  v2VerifiedMediaReceiptsV1?: WeakMap<VerifiedMediaUpload, UploadFacts>;
};
const receipts = (receiptState.v2VerifiedMediaReceiptsV1 ??= new WeakMap<
  VerifiedMediaUpload,
  UploadFacts
>());
const verificationFailed = () =>
  new AppError('MEDIA_VERIFICATION_FAILED', 409, 'Cần kiểm tra lại ảnh đã tải.');
const conflict = () =>
  new AppError('MEDIA_CONFLICT', 409, 'Trạng thái ảnh đã thay đổi; cần kiểm tra lại.');

/** Outside any DB transaction: normalize source and compare the exact stored object.
 * Caller authenticates before CPU/I/O and uploads to a server-created write-once key
 * with upsert disabled. The injected reader must bind identity to an authenticated,
 * immutable object; this helper cannot establish provider ACL/version guarantees.
 */
export async function verifyMediaUpload(
  input: {
    id: string;
    bucket: string;
    version: number;
    sourceBytes: Uint8Array;
    sourceMime: string;
  },
  fetchObject: StorageObjectReader,
): Promise<VerifiedMediaUpload> {
  try {
    const { id, bucket, version, sourceMime } = input;
    const identity = privateStorageIdentity(bucket, id);
    if (
      !Number.isSafeInteger(version) ||
      version < 1 ||
      version >= Number.MAX_SAFE_INTEGER ||
      !input.sourceBytes.byteLength ||
      input.sourceBytes.byteLength > maxStorageImageBytes
    )
      throw verificationFailed();
    // Take a copy before awaiting so external mutation cannot change source facts.
    const source = Buffer.from(input.sourceBytes);
    const image = await normalizeImage(source, sourceMime);
    const metadata = await sharp(source).metadata();
    const response = await streamPrivateMedia(id, {
      bucket: identity.bucket,
      authorize: async () => {},
      fetchObject,
    });
    const actual = Buffer.from(await response.arrayBuffer());
    const expectedHash = createHash('sha256').update(image.bytes).digest();
    const actualHash = createHash('sha256').update(actual).digest();
    if (actual.length !== image.bytes.length || !timingSafeEqual(expectedHash, actualHash))
      throw verificationFailed();
    const receipt = Object.freeze({ assetId: id });
    receipts.set(receipt, {
      id,
      bucket: identity.bucket,
      objectKey: identity.objectKey,
      version,
      sourceMime,
      sourceBytes: source.length,
      sourceWidth: metadata.width!,
      sourceHeight: metadata.height!,
      normalizedBytes: actual.length,
      normalizedWidth: image.width,
      normalizedHeight: image.height,
      sha256: actualHash,
      verifiedAt: Date.now(),
    });
    return receipt;
  } catch {
    // Object reads may contain provider URLs/tokens in exception details; never surface them.
    throw verificationFailed();
  }
}

/** Must use the same leased connection and lock the verified server session/admin
 * authority in this transaction. No HTTP/provider refresh/network inside this callback.
 * Returns only a server-resolved identity, never an admin ID from request JSON.
 */
export type AuthorizeMediaTransaction = (client: TransactionClient) => Promise<{ adminId: string }>;

export async function finalizePostgresMedia(
  client: TransactionClient,
  receipt: VerifiedMediaUpload,
  authorizeInTransaction: AuthorizeMediaTransaction,
): Promise<{ id: string; version: number }> {
  const facts = receipts.get(receipt);
  if (!facts || Date.now() - facts.verifiedAt > 5 * 60_000 || Date.now() < facts.verifiedAt)
    throw verificationFailed();
  let commitAttempted = false;
  await client.query('BEGIN');
  try {
    await client.query('SET LOCAL search_path = pg_catalog');
    await client.query("SET LOCAL statement_timeout = '5s'");
    await client.query("SET LOCAL lock_timeout = '2s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '5s'");
    const authorize = async () => {
      try {
        const authority = await authorizeInTransaction(client);
        if (!/^[0-9a-f-]{36}$/i.test(authority.adminId)) throw new Error('Invalid authority');
        return authority.adminId;
      } catch {
        throw new AppError('UNAUTHORIZED', 401, 'Phiên quản trị không còn hợp lệ.');
      }
    };
    const adminId = await authorize();
    const row = (
      await client.query(
        `SELECT created_by_admin_id,bucket_name,object_key,source_mime,state,version,
       upload_expires_at>clock_timestamp() AS upload_valid
       FROM v2.media_assets WHERE id=$1 FOR UPDATE`,
        [facts.id],
      )
    ).rows[0];
    if (
      !row ||
      row.created_by_admin_id !== adminId ||
      row.bucket_name !== facts.bucket ||
      row.object_key !== facts.objectKey ||
      row.source_mime !== facts.sourceMime ||
      row.state !== 'initiated' ||
      Number(row.version) !== facts.version ||
      row.upload_valid !== true
    )
      throw conflict();
    if ((await authorize()) !== adminId)
      throw new AppError('UNAUTHORIZED', 401, 'Phiên quản trị không còn hợp lệ.');
    const updated = await client.query(
      `UPDATE v2.media_assets SET state='ready',source_bytes=$3,source_width=$4,source_height=$5,
       normalized_bytes=$6,normalized_width=$7,normalized_height=$8,normalized_sha256=$9,
       validated_at=clock_timestamp(),version=version+1
       WHERE id=$1 AND version=$2 AND state='initiated' AND upload_expires_at>clock_timestamp()
       RETURNING id,version`,
      [
        facts.id,
        facts.version,
        facts.sourceBytes,
        facts.sourceWidth,
        facts.sourceHeight,
        facts.normalizedBytes,
        facts.normalizedWidth,
        facts.normalizedHeight,
        facts.sha256,
      ],
    );
    if (updated.rows.length !== 1) throw conflict();
    commitAttempted = true;
    await client.query('COMMIT');
    return { id: facts.id, version: facts.version + 1 };
  } catch (error) {
    let rollbackFailed = false;
    try {
      await client.query('ROLLBACK');
    } catch {
      rollbackFailed = true;
    }
    if (commitAttempted || rollbackFailed) {
      // A commit may have reached the server. No retry, overwrite or provider delete.
      throw new AppError(
        'MEDIA_OUTCOME_UNKNOWN',
        503,
        'Chưa xác định kết quả; cần đối chiếu trạng thái ảnh.',
      );
    }
    if (error instanceof AppError) throw error;
    throw new AppError('MEDIA_FINALIZE_FAILED', 503, 'Chưa thể xác nhận ảnh sẵn sàng.');
  }
}

/** Current service/project publication eligibility only; an old revision is not a reference.
 * Articles need their own reviewed SQL model before wiring M2 to this local foundation.
 */
export async function isPostgresMediaPublic(
  client: TransactionClient,
  id: string,
): Promise<boolean> {
  privateStorageIdentity('v2-media', id);
  const result = await client.query(
    `SELECT EXISTS (
      SELECT 1 FROM v2.media_assets m
      JOIN v2.publication_revisions r ON r.image_asset_id=m.id
      JOIN v2.content_items i ON i.id=r.content_id AND i.current_revision=r.revision
      WHERE m.id=$1 AND m.state='ready' AND i.visibility='published' AND i.deleted_at IS NULL
    ) AS eligible`,
    [id],
  );
  return result.rows[0]?.eligible === true;
}

/** Operation-only runtime path. SQL owns transaction/permission checks; no outer
 * BEGIN, retries or caller-supplied facts. The connection comes from a reviewed role boundary.
 */
export async function finalizeMediaOperation(
  client: TransactionClient,
  receipt: VerifiedMediaUpload,
  tokenDigest: Uint8Array,
  csrfDigest: Uint8Array,
): Promise<{ id: string; version: number }> {
  const facts = receipts.get(receipt);
  if (!facts || Date.now() - facts.verifiedAt > 5 * 60_000 || Date.now() < facts.verifiedAt)
    throw verificationFailed();
  if (tokenDigest?.byteLength !== 32 || csrfDigest?.byteLength !== 32)
    throw new AppError('UNAUTHORIZED', 401, 'Phiên quản trị không còn hợp lệ.');
  const verified = {
    id: facts.id,
    version: facts.version,
    bucket: facts.bucket,
    objectKey: facts.objectKey,
    sourceMime: facts.sourceMime,
    sourceBytes: facts.sourceBytes,
    sourceWidth: facts.sourceWidth,
    sourceHeight: facts.sourceHeight,
    normalizedBytes: facts.normalizedBytes,
    normalizedWidth: facts.normalizedWidth,
    normalizedHeight: facts.normalizedHeight,
    sha256: facts.sha256.toString('hex'),
  };
  let response: unknown;
  try {
    const result = await client.query<{ value: unknown }>(
      'SELECT v2.finalize_media($1,$2,$3::jsonb) AS value',
      [Buffer.from(tokenDigest), Buffer.from(csrfDigest), JSON.stringify(verified)],
    );
    response = result.rows.length === 1 ? result.rows[0].value : undefined;
  } catch (error) {
    const failure = error as { code?: unknown; message?: unknown };
    if (failure?.code === '28000')
      throw new AppError('UNAUTHORIZED', 401, 'Phiên quản trị không còn hợp lệ.');
    if (failure?.code === '40001' && failure.message === 'MEDIA_CONFLICT') throw conflict();
    if (failure?.code === '55000' && failure.message === 'MEDIA_DISABLED')
      throw new AppError('MEDIA_DISABLED', 503, 'Lưu trữ ảnh chưa sẵn sàng.');
    if (failure?.code === '22023' && failure.message === 'INVALID_MEDIA_FACTS')
      throw verificationFailed();
    throw new AppError(
      'MEDIA_OUTCOME_UNKNOWN',
      503,
      'Chưa xác định kết quả; cần đối chiếu trạng thái ảnh.',
    );
  }
  if (
    typeof response !== 'object' ||
    response === null ||
    Array.isArray(response) ||
    Object.keys(response).length !== 2 ||
    !Object.hasOwn(response, 'id') ||
    !Object.hasOwn(response, 'version') ||
    (response as { id: unknown }).id !== facts.id ||
    (response as { version: unknown }).version !== facts.version + 1
  )
    throw new AppError(
      'MEDIA_OUTCOME_UNKNOWN',
      503,
      'Chưa xác định kết quả; cần đối chiếu trạng thái ảnh.',
    );
  return { id: facts.id, version: facts.version + 1 };
}
