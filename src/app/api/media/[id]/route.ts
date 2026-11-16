import { cookies } from 'next/headers';
import { sessionCookie } from '@/lib/api-auth';
import { getStore, getSessions, getArticleStore } from '@/lib/store';
import { AppError } from '@/lib/errors';
import { errorResponse } from '@/lib/http';
import { publicMediaReference, readLocalImage } from '@/lib/media';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = (await context.params).id;
    const store = getStore();
    if (!publicMediaReference(store, `/api/media/${id}`) && !getArticleStore().isPublicMedia(`/api/media/${id}`)) {
      const token = (await cookies()).get(sessionCookie)?.value;
      if (!getSessions().verify(token)) throw new AppError('NOT_FOUND', 404, 'Không tìm thấy ảnh.');
    }
    const bytes = await readLocalImage(id);
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
