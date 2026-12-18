import Link from 'next/link';
import { Illustration } from './illustration';
import './page-intro.css';

export interface IntroMedia {
  src: string;
  alt: string;
  caption: string;
  description?: string;
}
export function PageIntro({
  eyebrow,
  title,
  description,
  media,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  media?: IntroMedia;
  action?: { href: string; label: string };
}) {
  return (
    <section className={`page-intro${media ? ' page-intro--media' : ''}`}>
      <div className={`container${media ? ' page-intro-layout' : ''}`}>
        <div className="page-intro-copy">
          <nav className="breadcrumb" aria-label="Đường dẫn trang">
            <Link href="/">Trang chủ</Link>
            <span>/</span>
            <span>{title}</span>
          </nav>
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
          {action && (
            <Link href={action.href} className="button button-gold page-intro-action">
              {action.label} ↗
            </Link>
          )}
        </div>
        {media && (
          <figure className="page-intro-media">
            <div className="page-intro-visual">
              <Illustration
                src={media.src}
                alt={media.alt}
                width={960}
                height={720}
                loading="eager"
                fetchPriority="high"
                sizes="(max-width: 760px) 100vw, 45vw"
              />
            </div>
            <figcaption>
              <strong>{media.caption}</strong>
              <span>{media.description ?? media.alt}</span>
            </figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}
