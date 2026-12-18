import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { ARTICLE_TOPICS, type PublicArticle } from '@/lib/article-types';
import { articleData } from '@/lib/article-data';
import '@/app/news/articles.css';
import { WorkMark } from './work-mark';
import { CardSlideshow } from './card-slideshow';
import { cardImages } from '@/lib/card-media';

export function articleDate(value: string) {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(value));
}

export function ArticleCards({
  articles,
  headingLevel = 3,
  withImages = true,
}: {
  articles: PublicArticle[];
  headingLevel?: 2 | 3;
  withImages?: boolean;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className="article-grid">
      {articles.map((article, index) => (
        <article className="article-card" key={article.id}>
          {withImages && (
            <CardSlideshow
              key={`${article.id}:${article.revision}`}
              images={cardImages(article)}
              href={`/news/${article.slug}`}
              title={article.title}
              className="article-card-image"
            />
          )}
          <div className="article-card-body">
            {!withImages && <WorkMark index={index + 2} />}
            <div className="article-meta">
              <span>{ARTICLE_TOPICS[article.topic]}</span>
              <time dateTime={article.publishedAt}>{articleDate(article.publishedAt)}</time>
            </div>
            <Heading>
              <Link href={`/news/${article.slug}`}>
                {article.title}
                <ArrowUpRight size={20} aria-hidden="true" />
              </Link>
            </Heading>
            <p>{article.summary}</p>
            <Link className="article-read" href={`/news/${article.slug}`}>
              Đọc bài viết <span className="sr-only">{article.title}</span>
              <span aria-hidden="true"> →</span>
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}

export async function LatestArticles() {
  const articles = (await articleData.listPublished()).items.slice(0, 3);
  return (
    <section
      className="section section-tint latest-articles"
      aria-labelledby="latest-articles-heading"
    >
      <div className="container">
        <div className="section-heading">
          <div>
            <span className="eyebrow">TIN TỨC & KIẾN THỨC CƠ KHÍ</span>
            <h2 id="latest-articles-heading">
              Hiểu hạng mục.
              <br />
              Chuẩn bị tốt hơn.
            </h2>
          </div>
          <div>
            <p>
              Những bài viết mới nhất về vật liệu, nhu cầu sử dụng và cách chuẩn bị trước khi trao
              đổi công việc.
            </p>
            <Link className="article-read" href="/news">
              Xem thư viện bài viết →
            </Link>
          </div>
        </div>
        {articles.length ? (
          <ArticleCards articles={articles} />
        ) : (
          <p className="article-empty">
            Chưa có bài viết được công bố. Bạn vẫn có thể{' '}
            <Link href="/contact">gửi yêu cầu tư vấn</Link>.
          </p>
        )}
      </div>
    </section>
  );
}
