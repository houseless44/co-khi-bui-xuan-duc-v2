import { requireAdmin } from '@/lib/api-auth';
import { AppError } from '@/lib/errors';
import { handle } from '@/lib/http';
import { saveLocalImage, maxImageBytes } from '@/lib/media';
import { runtimeMode } from '@/lib/runtime';
import { getLiveMediaService } from '@/lib/media-runtime';

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAdmin(request, true);
    const type = request.headers.get('content-type') ?? '';
    if (!type.startsWith('multipart/form-data;'))
      throw new AppError('CONTENT_TYPE', 415, 'Chọn một tệp ảnh để tải lên.');
    const limit = maxImageBytes + 65_536;
    if (Number(request.headers.get('content-length')) > limit)
      throw new AppError('IMAGE_TOO_LARGE', 413, 'Ảnh tối đa 2 MiB.');
    const reader = request.body?.getReader();
    if (!reader) throw new AppError('INVALID_IMAGE', 422, 'Chưa chọn ảnh.');
    const chunks: Uint8Array[] = [];
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        throw new AppError('IMAGE_TOO_LARGE', 413, 'Ảnh tối đa 2 MiB.');
      }
      chunks.push(value);
    }
    let data: FormData;
    try {
      data = await new Response(Buffer.concat(chunks), {
        headers: { 'Content-Type': type },
      }).formData();
    } catch {
      throw new AppError('INVALID_IMAGE', 422, 'Không đọc được tệp ảnh.');
    }
    const file = data.get('file');
    if (!(file instanceof File) || [...data.keys()].length !== 1)
      throw new AppError('INVALID_IMAGE', 422, 'Chỉ chọn một tệp ảnh.');
    if (runtimeMode() === 'supabase')
      return {
        data: await getLiveMediaService().upload(
          { token: auth.token, csrfToken: auth.session.csrfToken },
          Buffer.from(await file.arrayBuffer()),
          file.type,
        ),
      };
    return {
      data: await saveLocalImage(Buffer.from(await file.arrayBuffer()), file.type, () =>
        requireAdmin(request, true),
      ),
    };
  });
}
