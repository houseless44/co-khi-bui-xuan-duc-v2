import { Illustration as Image } from '@/components/illustration';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowUpRight, Check } from 'lucide-react';
import { getPublicServiceBySlug } from '@/lib/content';
import { ServiceContactButton } from '@/components/service-contact-button';
import { FaqList } from '@/components/faq-list';
import { businessProfile } from '@/lib/business-profile';
import { RequestExamples } from '@/components/request-examples';
import { IllustrativeFeedback } from '@/components/illustrative-feedback';
import { guideAnchor, workshopGuides } from '@/lib/workshop-guides';
import { ManualCarousel } from '@/components/manual-carousel';
import { mediaForService, mediaPhoto } from '@/lib/owner-media';
import { publicCover } from '@/lib/public-media';
import { serviceVisuals } from '@/lib/service-visuals';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = await getPublicServiceBySlug(slug);
  if (!item) notFound();
  return { title: item.title, description: item.summary };
}
export default async function ServiceDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await getPublicServiceBySlug(slug);
  if (!item) notFound();
  const media = mediaForService(slug);
  const photo = mediaPhoto(item.image);
  const cover =
    item.gallery === undefined
      ? publicCover('service', slug, item.image, photo?.caption ?? item.title)
      : { src: item.image, alt: photo?.caption ?? item.title };
  const reference = serviceVisuals(slug)?.detail;
  const gallery = [
    cover,
    ...(item.gallery ?? [
      ...media.photos.map((p) => ({ src: p.src, alt: p.caption })),
      ...(reference ? [reference] : []),
    ]),
  ].filter((p, i, all) => all.findIndex((other) => other.src === p.src) === i);
  return (
    <>
      <section className="page-intro">
        <div className="container">
          <nav className="breadcrumb" aria-label="Đường dẫn trang">
            <Link href="/">Trang chủ</Link>
            <span>/</span>
            <Link href="/services">Dịch vụ</Link>
            <span>/</span>
            <span>{item.title}</span>
          </nav>
          <span className="eyebrow">{item.category}</span>
          <h1>{item.title}</h1>
          <p>{item.summary}</p>
        </div>
      </section>
      <section className="page-content">
        <div className="container detail-grid">
          <article>
            <div className="service-gallery">
              <ManualCarousel
                title={`Hình ảnh ${item.title}`}
                description="Xem các góc vật liệu, bố cục và thao tác. Bấm mũi tên hoặc vuốt ngang để xem thêm."
              >
                {gallery.map((image, index) => (
                  <figure key={image.src}>
                    <Image
                      width={1200}
                      height={900}
                      unoptimized
                      className="detail-cover"
                      src={image.src}
                      alt={image.alt}
                      loading={index === 0 ? 'eager' : 'lazy'}
                    />
                    <figcaption>{image.alt}</figcaption>
                  </figure>
                ))}
              </ManualCarousel>
            </div>
            <div className="detail-text">
              <h2>
                Hiểu đúng nhu cầu.
                <br />
                Bắt đầu đúng hạng mục.
              </h2>
              {item.description.split('\n\n').map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {item.scope.length > 0 && (
                <>
                  <h2>Nội dung có thể trao đổi</h2>
                  <ul className="check-list">
                    {item.scope.map((s) => (
                      <li key={s}>
                        <Check size={16} />
                        {s}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {item.sections?.map((section) => (
                <section className="service-detail-section" key={section.heading}>
                  <h2>{section.heading}</h2>
                  {section.body.split('\n\n').map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </section>
              ))}
            </div>
            {Boolean(item.faqs?.length) && (
              <FaqList title="Câu hỏi về hạng mục này" items={item.faqs ?? []} />
            )}
          </article>
          <aside className="detail-aside">
            <span className="eyebrow">TRAO ĐỔI VỀ HẠNG MỤC NÀY</span>
            <h2>
              Bạn đang cần
              <br />
              tư vấn thêm?
            </h2>
            <p>
              Chia sẻ hiện trạng, khu vực và thời gian mong muốn. Bạn có thể kiểm tra lại toàn bộ
              thông tin trước khi gửi.
            </p>
            <ServiceContactButton service={item} />
            <a href={businessProfile.phoneHref} className="aside-phone">
              Gọi {businessProfile.phone}
            </a>
            <p className="note">
              Phương án, chi phí và thời gian cần được trao đổi trực tiếp sau khi làm rõ yêu cầu.
            </p>
            <Link className="text-link" href="/services">
              Khám phá dịch vụ khác <ArrowUpRight size={16} />
            </Link>
            <nav className="guide-related" aria-label="Hướng dẫn tham khảo liên quan">
              <h3>Gợi ý đọc thêm</h3>
              {workshopGuides
                .filter((guide) => !guide.serviceSlug || guide.serviceSlug === item.slug)
                .slice(0, 2)
                .map((guide) => (
                  <Link key={guide.slug} href={`/about#${guideAnchor(guide.slug)}`}>
                    {guide.title}
                  </Link>
                ))}
            </nav>
          </aside>
        </div>
      </section>
      <section className="section section-tint">
        <div className="container">
          <RequestExamples services={[item]} serviceId={item.id} />
        </div>
      </section>
      <section className="section">
        <div className="container">
          <IllustrativeFeedback services={[item]} serviceId={item.id} />
        </div>
      </section>
    </>
  );
}
