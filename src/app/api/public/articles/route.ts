import { articleData } from '@/lib/article-data';
import { handle } from '@/lib/http';
import { parseArticleQuery } from '@/lib/article-query';

export async function GET(request: Request) {
  return handle(async () => ({ data: await articleData.listPublished(parseArticleQuery(new URL(request.url).searchParams)) }));
}
