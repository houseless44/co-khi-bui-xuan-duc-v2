import type { Metadata } from 'next';
import Link from 'next/link';
import { PageIntro } from '@/components/page-intro';
import { ArticleCards } from '@/components/article-cards';
import { workshopScenes } from '@/lib/workshop-scenes';
import { articleData } from '@/lib/article-data';
import { ARTICLE_TOPICS, type ArticleQuery } from '@/lib/article-types';
import { parseArticleQuery } from '@/lib/article-query';

export const metadata: Metadata = {
  title: 'Tin tức & Kiến thức cơ khí',
  description:
    'Tìm hiểu hàn kim loại, mái tôn, cửa cổng và cách chuẩn bị nhu cầu thi công qua các bài viết có nguồn tham khảo.',
};

function queryLink(query: ArticleQuery, page: number) {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.topic) params.set('topic', query.topic);
  params.set('page', String(page));
  return `/news?${params.toString()}`;
}

// Next 16 async searchParams: https://nextjs.org/docs/app/api-reference/file-conventions/page
export default async function News({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value])
      params.append(key, item);
  }
  let query: ArticleQuery = { q: '', topic: '', page: 1 };
  let invalid = false;
  try {
    query = parseArticleQuery(params);
  } catch {
    invalid = true;
  }
  const result = invalid ? null : await articleData.listPublished(query);
  const pages = result ? Math.ceil(result.total / result.pageSize) : 0;
  return (
    <>
      <PageIntro
        media={workshopScenes.news}
        eyebrow="THƯ VIỆN THAM KHẢO"
        title="Tin tức & Kiến thức cơ khí"
        description="Hiểu thêm về hạng mục bạn đang quan tâm, nhận biết những thông tin cần chuẩn bị và trao đổi công việc rõ ràng hơn."
      />
      <section className="section">
        <div className="container">
          <form
            action="/news"
            method="get"
            className="article-filters"
            aria-label="Tìm và lọc bài viết"
          >
            <div>
              <label htmlFor="article-search">Tìm theo nội dung</label>
              <input
                id="article-search"
                name="q"
                type="search"
                maxLength={80}
                defaultValue={query.q}
                placeholder="Ví dụ: mái tôn, cửa sắt…"
              />
            </div>
            <div>
              <label htmlFor="article-topic">Chủ đề</label>
              <select id="article-topic" name="topic" defaultValue={query.topic}>
                <option value="">Tất cả chủ đề</option>
                {Object.entries(ARTICLE_TOPICS).map(([key, title]) => (
                  <option key={key} value={key}>
                    {title}
                  </option>
                ))}
              </select>
            </div>
            <button className="button button-navy" type="submit">
              Tìm bài viết
            </button>
          </form>
          {invalid ? (
            <div className="article-empty" role="alert">
              <h2>Bộ lọc chưa hợp lệ</h2>
              <p>
                Hãy dùng biểu mẫu trên để tìm lại. Từ khóa tối đa 80 ký tự; mỗi bộ lọc chỉ nhận một
                giá trị.
              </p>
              <Link className="article-read" href="/news">
                Xóa bộ lọc →
              </Link>
            </div>
          ) : (
            <>
              <p className="article-result-count">
                {result!.total} bài viết đã công bố{query.q ? ` cho “${query.q}”` : ''}.
              </p>
              {result!.items.length ? (
                <ArticleCards articles={result!.items} headingLevel={2} withImages />
              ) : (
                <div className="article-empty">
                  <h2>Chưa tìm thấy bài viết phù hợp</h2>
                  <p>
                    Thử từ khóa ngắn hơn hoặc chọn chủ đề khác. Nếu đang cần hỗ trợ một hạng mục,
                    bạn có thể gửi yêu cầu trực tiếp.
                  </p>
                  <Link className="article-read" href="/news">
                    Xem tất cả bài viết →
                  </Link>
                  <Link className="article-read" href="/contact">
                    Liên hệ tư vấn →
                  </Link>
                </div>
              )}
              {pages > 1 && (
                <nav className="article-pagination" aria-label="Phân trang bài viết">
                  {query.page > 1 && (
                    <Link href={queryLink(query, query.page - 1)}>← Trang trước</Link>
                  )}
                  <span>
                    Trang {query.page} / {pages}
                  </span>
                  {query.page < pages && (
                    <Link href={queryLink(query, query.page + 1)}>Trang sau →</Link>
                  )}
                </nav>
              )}
            </>
          )}
          <p className="article-disclaimer">
            Nội dung giúp tham khảo và chuẩn bị trao đổi; không thay thế khảo sát hiện trạng, hướng
            dẫn của nhà sản xuất hoặc đánh giá chuyên môn tại công trình.
          </p>
        </div>
      </section>
    </>
  );
}
