import { AppError, isPublicError } from './errors';

export function json(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

export function errorResponse(error: unknown) {
  if (isPublicError(error)) {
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

export async function readBoundedBody(request: Request, limit: number, timeoutMs = 10_000) {
  if (Number(request.headers.get('content-length')) > limit)
    throw new AppError('PAYLOAD_TOO_LARGE', 413, 'Nội dung quá dài.');
  const reader = request.body?.getReader();
  if (!reader) throw new AppError('INVALID_JSON', 400, 'Thiếu dữ liệu gửi.');
  const chunks: Uint8Array[] = [];
  let length = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new AppError('REQUEST_TIMEOUT', 408, 'Hết thời gian nhận dữ liệu.'));
      void reader.cancel().catch(() => {});
    }, timeoutMs);
  });
  try {
    while (true) {
      const { done, value } = await Promise.race([reader.read(), timeout]);
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        void reader.cancel().catch(() => {});
        throw new AppError('PAYLOAD_TOO_LARGE', 413, 'Nội dung quá dài.');
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks);
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
}

export async function readJson(request: Request, limit = 32_768): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
    throw new AppError('CONTENT_TYPE', 415, 'Yêu cầu phải sử dụng dữ liệu JSON.');
  const bytes = await readBoundedBody(request, limit);
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    throw new AppError('INVALID_JSON', 400, 'Dữ liệu gửi không hợp lệ.');
  }
}
