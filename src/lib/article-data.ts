import 'server-only';
import { runtimeMode } from './runtime';
import { getArticleStore } from './store';
import { getDatabaseRuntime } from './database-runtime';
import { PostgresArticleDal } from './postgres-article-dal';
import type { ArticleQuery } from './article-types';

type Context = { token: string; csrfToken: string };
function live() {
  const { adminAuthority, publicAuthority } = getDatabaseRuntime();
  return new PostgresArticleDal({ admin: adminAuthority, public: publicAuthority });
}
export const articleData = {
  async list(token: string, trash = false) {
    return runtimeMode() === 'mock' ? getArticleStore().list(trash) : live().list(token, trash);
  },
  async get(token: string, id: string) {
    return runtimeMode() === 'mock' ? getArticleStore().get(id) : live().get(token, id);
  },
  async create(context: Context, draft: unknown) {
    return runtimeMode() === 'mock'
      ? getArticleStore().create(draft)
      : live().create(context, draft);
  },
  async mutate(context: Context, id: string, input: unknown) {
    return runtimeMode() === 'mock'
      ? getArticleStore().mutate(id, input)
      : live().mutate(context, id, input);
  },
  async listPublished(query: Partial<ArticleQuery> = {}) {
    return runtimeMode() === 'mock'
      ? getArticleStore().listPublished(query)
      : live().listPublished(query);
  },
  async getPublishedBySlug(slug: string) {
    return runtimeMode() === 'mock'
      ? getArticleStore().getPublishedBySlug(slug)
      : live().getPublished(slug);
  },
  async related(id: string, limit = 3) {
    return runtimeMode() === 'mock'
      ? getArticleStore().related(id, limit)
      : live().related(id, limit);
  },
};
