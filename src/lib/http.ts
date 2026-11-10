import { AppError } from './errors';
import { DomainError } from './domain';

export function json(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

export function errorResponse(error: unknown) {
  if (error instanceof AppError || error instanceof DomainError) {
    const fields = 'fields' in error ? error.fields : undefined;
    const service = 'service' in error ? error.service : undefined;
    return json(
      {
        error: { code: error.code, message: error.message, ...(fields ? { fields } : {}) },
        ...(service ? { service } : {}),
      },
      error.status,
    );
  }
  return json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Không thể hoàn tất yêu cầu. Vui lòng thử lại sau.',
      },
    },
    500,
  );
}

export async function handle(work: () => unknown | Promise<unknown>) {
  try {
    return json(await work());
  } catch (error) {
    return errorResponse(error);
  }
}

export async function readJson(request: Request): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    throw new AppError('CONTENT_TYPE', 415, 'Yêu cầu phải sử dụng dữ liệu JSON.');
  }
  const limit = 32_768;
  if (Number(request.headers.get('content-length')) > limit)
    throw new AppError('PAYLOAD_TOO_LARGE', 413, 'Nội dung quá dài.');
  const reader = request.body?.getReader();
  if (!reader) throw new AppError('INVALID_JSON', 400, 'Thiếu dữ liệu gửi.');
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel();
      throw new AppError('PAYLOAD_TOO_LARGE', 413, 'Nội dung quá dài.');
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new AppError('INVALID_JSON', 400, 'Dữ liệu gửi không hợp lệ.');
  }
}
