import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Illustration } from '@/components/illustration';
import { guideAnchor, relatedPublishedService, workshopGuides } from '@/lib/workshop-guides';
import type { PublicContent } from '@/lib/types';
const guideVisuals: Record<string, { src: string; alt: string }> = {
  'chuan-bi-thong-tin-han': {
    src: '/images/context-workers.webp',
    alt: 'Trao đổi thao tác và bố trí chi tiết gia công.',
  },
  'trao-doi-lua-chon-mai-che': {
    src: '/images/project-roof.jpg',
    alt: 'Hình dáng mái và cách bố trí phần lợp.',
  },
  'gui-yeu-cau-tu-van-ro-rang': {
    src: '/images/context-consultation.webp',
    alt: 'Trao đổi yêu cầu qua bản vẽ và hiện trạng.',
  },
};

interface GuideProps {
  services: PublicContent[];
}

const compiledDate = <time dateTime="2026-11-10">10/11/2026</time>;

export function KnowledgePreview({ services, limit = 3 }: GuideProps & { limit?: number }) {
  return (
    <section className="section knowledge-preview" aria-labelledby="knowledge-preview-title">
      <div className="container">
        <div className="section-heading">
          <div>
            <span className="eyebrow">CHUẨN BỊ CHO CUỘC TRAO ĐỔI</span>
            <h2 id="knowledge-preview-title">Kiến thức cơ khí</h2>
          </div>
          <Link href="/about#workshop-guides" className="text-link">
            Xem các hướng dẫn <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <p className="section-intro">
          Những gợi ý dễ hiểu để mô tả nhu cầu và đặt câu hỏi đúng. Nội dung tham khảo, không thay
          thế khảo sát hoặc hướng dẫn kỹ thuật tại công trình.
        </p>
        <div className="guide-preview-grid">
          {workshopGuides.slice(0, Math.max(0, limit)).map((guide) => {
            const service = relatedPublishedService(guide, services);
            return (
              <article className="guide-card" key={guide.slug}>
                <div className="guide-card-body">
                  <span className="eyebrow">HƯỚNG DẪN THAM KHẢO</span>
                  <h3>
                    <Link href={`/about#${guideAnchor(guide.slug)}`}>{guide.title}</Link>
                  </h3>
                  <p>{guide.excerpt}</p>
                  <p className="guide-date">Biên soạn cho V2 · {compiledDate}</p>
                  {service && (
                    <Link href={`/services/${service.slug}`} className="text-link">
                      Tìm hiểu {service.title.toLocaleLowerCase('vi-VN')}
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function WorkshopGuides({ services }: GuideProps) {
  return (
    <section
      className="section workshop-guides"
      id="workshop-guides"
      aria-labelledby="workshop-guides-title"
    >
      <div className="container">
        <span className="eyebrow">HIỂU NHU CẦU TRƯỚC KHI CHỌN PHƯƠNG ÁN</span>
        <h2 id="workshop-guides-title">Kiến thức cơ khí</h2>
        <p className="section-intro">
          Sáu hướng dẫn tham khảo giúp bạn chuẩn bị thông tin ban đầu và trao đổi nhu cầu rõ ràng
          hơn. Nội dung không thay thế khảo sát, đánh giá kỹ thuật hoặc hướng dẫn của nhà sản xuất.
          Hình ảnh ghi lại khung, vật tư và bề mặt để hỗ trợ quan sát từng hạng mục.
        </p>
        <nav className="guide-index" aria-label="Các hướng dẫn kiến thức cơ khí">
          <ol>
            {workshopGuides.map((guide) => (
              <li key={guide.slug}>
                <a href={`#${guideAnchor(guide.slug)}`}>{guide.title}</a>
              </li>
            ))}
          </ol>
        </nav>
        {workshopGuides.map((guide, index) => {
          const service = relatedPublishedService(guide, services);
          const visual = guideVisuals[guide.slug];
          return (
            <article
              className={`guide-detail${visual ? '' : ' guide-detail--text'}`}
              id={guideAnchor(guide.slug)}
              aria-labelledby={`${guideAnchor(guide.slug)}-title`}
              key={guide.slug}
            >
              {visual && (
                <figure className="guide-detail-image">
                  <Illustration
                    src={visual.src}
                    alt={visual.alt}
                    width={1000}
                    height={680}
                    loading="lazy"
                  />
                  <figcaption>{visual.alt}</figcaption>
                </figure>
              )}
              <div className="guide-detail-content">
                <p className="guide-date">Biên soạn cho V2 · {compiledDate}</p>
                <h3 id={`${guideAnchor(guide.slug)}-title`}>{guide.title}</h3>
                <p className="guide-excerpt">{guide.excerpt}</p>
                {guide.details.map((detail) => (
                  <section key={detail.heading}>
                    <h4>{detail.heading}</h4>
                    <p>{detail.body}</p>
                  </section>
                ))}
                <div className="guide-actions">
                  {service && (
                    <Link href={`/services/${service.slug}`} className="text-link">
                      Tìm hiểu {service.title.toLocaleLowerCase('vi-VN')}{' '}
                      <ArrowUpRight size={18} aria-hidden="true" />
                    </Link>
                  )}
                  <Link href="/contact" className="text-link">
                    Trao đổi nhu cầu của bạn <ArrowUpRight size={18} aria-hidden="true" />
                  </Link>
                </div>
                <nav className="guide-related" aria-label={`Đọc thêm sau: ${guide.title}`}>
                  <h4>Đọc thêm cùng chủ đề</h4>
                  <ul>
                    {[1, 2].map((offset) => {
                      const related = workshopGuides[(index + offset) % workshopGuides.length];
                      return (
                        <li key={related.slug}>
                          <Link href={`/about#${guideAnchor(related.slug)}`}>{related.title}</Link>
                        </li>
                      );
                    })}
                  </ul>
                </nav>
              </div>
            </article>
          );
        })}
        <aside className="guide-sources" aria-labelledby="guide-sources-title">
          <h3 id="guide-sources-title">Đọc thêm về an toàn</h3>
          <p>
            Tham khảo tổng quan của OSHA về{' '}
            <a href="https://www.osha.gov/welding-cutting-brazing">an toàn hàn, cắt kim loại</a> và{' '}
            <a href="https://www.osha.gov/fall-protection">phòng ngừa ngã cao</a>. Đây là nguồn bổ
            trợ về nhận biết rủi ro, không phải chứng nhận kỹ thuật, quy định áp dụng tại Việt Nam
            hay hướng dẫn tự thi công.
          </p>
        </aside>
      </div>
    </section>
  );
}
