import Link from 'next/link';
import { Illustration as Image } from '@/components/illustration';
import { ArrowUpRight } from 'lucide-react';
import type { PublicContent } from '@/lib/types';
export function ServiceCard({ item, index = 0 }: { item: PublicContent; index?: number }) {
  return (
    <Link href={`/services/${item.slug}`} className="service-card">
      <div className="card-image">
        <Image
          src={item.image || '/images/workshop.jpg'}
          width={900}
          height={640}
          unoptimized
          alt={`Hình minh họa ${item.title}`}
          loading="lazy"
        />
        <span className="image-note">Ảnh minh họa</span>
        <span className="card-number">{String(index + 1).padStart(2, '0')}</span>
      </div>
      <div className="service-card-body">
        <span className="eyebrow">{item.category}</span>
        <h3>
          {item.title}
          <ArrowUpRight size={24} />
        </h3>
        <p>{item.summary}</p>
      </div>
    </Link>
  );
}
export function ProjectCard({ item }: { item: PublicContent }) {
  return (
    <article className="project-card">
      <div className="card-image">
        <Image
          src={item.image || '/images/workshop.jpg'}
          width={900}
          height={850}
          unoptimized
          alt={`Hình minh họa ${item.title}`}
          loading="lazy"
        />
        <span className="image-note">Ảnh minh họa</span>
      </div>
      <div>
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
