import { getArticleStore } from '@/lib/store';
import { handle } from '@/lib/http';
import { parseArticleQuery } from '@/lib/article-query';

export async function GET(request: Request) {
  return handle(() => ({ data: getArticleStore().listPublished(parseArticleQuery(new URL(request.url).searchParams)) }));
}
