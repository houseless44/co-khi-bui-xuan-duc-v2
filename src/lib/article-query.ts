import { DomainError } from './domain';
import { articleQuerySchema } from './article-validation';
export function parseArticleQuery(params: URLSearchParams) {
  const input: Record<string, unknown> = {};
  for (const [key, value] of params) {
    if (key in input || !['q', 'topic', 'page'].includes(key))
      throw new DomainError('INVALID_QUERY', 400, 'Bộ lọc không hợp lệ.');
    input[key] = key === 'page' ? (/^[1-9]\d*$/.test(value) ? Number(value) : NaN) : value;
  }
  const result = articleQuerySchema.safeParse(input);
  if (!result.success) throw new DomainError('INVALID_QUERY', 400, 'Bộ lọc không hợp lệ.');
  return result.data;
}
