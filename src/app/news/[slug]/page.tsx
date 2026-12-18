import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Illustration } from '@/components/illustration';
import { ArticleCards, articleDate } from '@/components/article-cards';
import { ContactBand } from '@/components/content-cards';
import { articleData } from '@/lib/article-data';
import { getPublicServices } from '@/lib/content';
import { ARTICLE_TOPICS } from '@/lib/article-types';
import { mediaPhoto } from '@/lib/owner-media';
import { publicCover } from '@/lib/public-media';
import { articleVisuals } from '@/lib/article-visuals';

type Props = { params: Promise<{ slug: string }> };
// Metadata and body resolve the same published-only source. Next docs:
// https://nextjs.org/docs/app/api-reference/functions/generate-metadata
// https://nextjs.org/docs/app/api-reference/functions/not-found
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await articleData.getPublishedBySlug((await params).slug);
  if (!article) notFound();
  return {
    title: article.seoTitle || article.title,
    description: article.seoDescription || article.summary,
  };
}

export default async function ArticleDetail({ params }: Props) {
  const article = await articleData.getPublishedBySlug((await params).slug);
  if (!article) notFound();
  const related = await articleData.related(article.id);
  const legacyInline = articleVisuals(article.slug)?.inline;
  const gallery = article.gallery ?? (legacyInline ? [legacyInline] : []);
  const cover =
    article.gallery === undefined
      ? publicCover(
          'article',
          article.slug,
          article.image,
          mediaPhoto(article.image)?.caption ?? article.imageAlt,
        )
      : { src: article.image, alt: article.imageAlt };
  const services = (await getPublicServices()).filter((service) =>
    article.relatedServiceIds.includes(service.id),
  );
  return (
    <>
      <article className="article-detail container">
        <nav className="breadcrumb" aria-label="Đường dẫn trang">
          <Link href="/">Trang chủ</Link>
          <span aria-hidden="true">/</span>
          <Link href="/news">Tin tức & Kiến thức</Link>
          <span aria-hidden="true">/</span>
          <span>Bài viết</span>
        </nav>
        <header className="article-detail-header">
          <Link className="eyebrow" href={`/news?topic=${article.topic}`}>
            {ARTICLE_TOPICS[article.topic]}
          </Link>
          <h1>{article.title}</h1>
          <p className="article-lead">{article.summary}</p>
          <div className="article-meta">
            <span>
              Công bố <time dateTime={article.publishedAt}>{articleDate(article.publishedAt)}</time>
            </span>
            {article.updatedAt !== article.publishedAt && (
              <span>
                Cập nhật <time dateTime={article.updatedAt}>{articleDate(article.updatedAt)}</time>
              </span>
            )}
          </div>
        </header>
        <figure className="article-cover">
          <Illustration src={cover.src} alt={cover.alt} width={1200} height={750} loading="eager" />
          <figcaption>{cover.alt}</figcaption>
        </figure>
        <div className="article-reading-layout">
          <div className="article-body">
            {article.sections.map((section, index) => (
              <section key={index} id={`section-${index + 1}`}>
                <h2>{section.heading}</h2>
                <p>{section.body}</p>
                {index === Math.min(1, article.sections.length - 1) &&
                  gallery.map((inline) => (
                    <figure className="article-inline-photo" key={inline.src}>
                      <Illustration
                        src={inline.src}
                        alt={inline.alt}
                        width={1200}
                        height={800}
                        loading="lazy"
                      />
                      <figcaption>{inline.alt}</figcaption>
                    </figure>
                  ))}
              </section>
            ))}
            <section className="article-sources" aria-labelledby="article-sources-heading">
              <h2 id="article-sources-heading">Nguồn tham khảo</h2>
              <p>
                Các nguồn dùng để biên soạn nội dung. Điều kiện của từng hạng mục cần được kiểm tra
                riêng.
              </p>
              <ul>
                {article.sources.map((source, index) => (
                  <li key={index}>
                    <a href={source.url} rel="noopener noreferrer">
                      {source.title}
                      <span aria-hidden="true"> ↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
            <p className="article-disclaimer">
              Bài viết mang tính tham khảo, không phải báo giá hay cam kết về phương án, thời gian
              thi công hoặc bảo hành.
            </p>
          </div>
          <aside className="article-sidebar" aria-label="Trao đổi nhu cầu">
            <span className="eyebrow">BƯỚC TIẾP THEO</span>
            <h2>Hạng mục của bạn có gì khác?</h2>
            <p>
              Cho biết hiện trạng, vị trí và điều bạn muốn cải thiện. Phương án cụ thể cần được trao
              đổi trước khi thực hiện.
            </p>
            <Link href="/contact#consultation-form" className="button button-navy">
              Gửi yêu cầu tư vấn
            </Link>
            {services.length > 0 && (
              <>
                <h3>Dịch vụ liên quan</h3>
                <ul>
                  {services.map((service) => (
                    <li key={service.id}>
                      <Link href={`/services/${service.slug}`}>{service.title} →</Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        </div>
      </article>
      {related.length > 0 && (
        <section className="section section-tint" aria-labelledby="related-articles-heading">
          <div className="container">
            <div className="section-heading">
              <div>
                <span className="eyebrow">TIẾP TỤC TÌM HIỂU</span>
                <h2 id="related-articles-heading">Bài viết liên quan</h2>
              </div>
              <Link className="article-read" href="/news">
                Xem thư viện →
              </Link>
            </div>
            <ArticleCards articles={related} />
          </div>
        </section>
      )}
      <ContactBand />
    </>
  );
}
