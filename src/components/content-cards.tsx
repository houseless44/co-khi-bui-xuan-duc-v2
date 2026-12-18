import Link from 'next/link';
import { Illustration as Image } from '@/components/illustration';
import { ArrowUpRight } from 'lucide-react';
import type { PublicContent } from '@/lib/types';
import { mediaPhoto } from '@/lib/owner-media';
import { WorkMark } from './work-mark';
import { CardSlideshow } from './card-slideshow';
import { cardImages } from '@/lib/card-media';
export function ServiceCard({
  item,
  index = 0,
  showImage = true,
}: {
  item: PublicContent;
  index?: number;
  showImage?: boolean;
}) {
  return (
    <article className="service-card">
      {showImage && (
        <CardSlideshow
          key={`${item.id}:${item.revision}`}
          images={cardImages(item)}
          href={`/services/${item.slug}`}
          title={item.title}
          number={index + 1}
        />
      )}
      <div className="service-card-body">
        {!showImage && <WorkMark index={index} />}
        <span className="eyebrow">{item.category}</span>
        <h3>
          <Link href={`/services/${item.slug}`}>
            {item.title}
            <ArrowUpRight size={24} />
          </Link>
        </h3>
        <p>{item.summary}</p>
      </div>
    </article>
  );
}
export function ProjectCard({
  item,
  showImage = true,
}: {
  item: PublicContent;
  showImage?: boolean;
}) {
  const photo = mediaPhoto(item.image);
  return (
    <article className="project-card">
      {showImage && (
        <div className="card-image">
          <Image
            src={item.image || '/images/workshop.jpg'}
            width={900}
            height={850}
            unoptimized
            alt={photo?.caption ?? `Hình minh họa ${item.title}`}
            loading="lazy"
          />
        </div>
      )}
      <div>
        {!showImage && (
          <WorkMark index={item.slug.includes('mai') ? 2 : item.slug.includes('cua') ? 4 : 0} />
        )}
        <span className="eyebrow">{item.category}</span>
        <h3>{item.title}</h3>
        <p>{item.summary}</p>
        <p className="project-description">{item.description}</p>
        {item.scope.length > 0 && (
          <ul className="project-scope">
            {item.scope.map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
export function ContactBand() {
  return (
    <section className="contact-band">
      <div className="container">
        <div>
          <span className="eyebrow">TỪ Ý TƯỞNG ĐẾN HẠNG MỤC</span>
          <h2>
            Bạn đang cần một
            <br />
            giải pháp phù hợp?
          </h2>
        </div>
        <div>
          <p>
            Không cần chuẩn bị bản vẽ hoàn chỉnh.
            <br />
            Hãy bắt đầu bằng điều bạn đang cần.
          </p>
          <Link href="/contact" className="button button-gold">
            Trao đổi nhu cầu <ArrowUpRight size={19} />
          </Link>
        </div>
      </div>
    </section>
  );
}
