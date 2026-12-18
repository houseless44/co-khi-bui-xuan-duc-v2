import { requireAdmin } from '@/lib/api-auth';
import { AppError, isPublicError } from '@/lib/errors';
import { handle, readBoundedBody } from '@/lib/http';
import { saveLocalImage, maxImageBytes } from '@/lib/media';
import { runtimeMode } from '@/lib/runtime';
import { getLiveMediaService } from '@/lib/media-runtime';
import { withHostedAdmission } from '@/lib/hosted-admission';

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAdmin(request, true);
    return withHostedAdmission('media', async () => {
      const type = request.headers.get('content-type') ?? '';
      if (!type.startsWith('multipart/form-data;'))
        throw new AppError('CONTENT_TYPE', 415, 'Chọn một tệp ảnh để tải lên.');
      const limit = maxImageBytes + 65_536;
      let bytes: Awaited<ReturnType<typeof readBoundedBody>>;
      try {
        bytes = await readBoundedBody(request, limit);
      } catch (error) {
        if (isPublicError(error) && error.status === 413)
          throw new AppError('IMAGE_TOO_LARGE', 413, 'Ảnh tối đa 2 MiB.');
        if (isPublicError(error) && error.status === 400)
          throw new AppError('INVALID_IMAGE', 422, 'Chưa chọn ảnh.');
        throw error;
      }
      let data: FormData;
      try {
        data = await new Response(bytes, {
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
  });
}
