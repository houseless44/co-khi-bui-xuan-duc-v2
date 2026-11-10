'use client';
import { useId, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export function ManualCarousel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode[];
}) {
  const id = useId();
  const track = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(0);
  if (!children.length) return null;
  function move(next: number) {
    const bounded = Math.max(0, Math.min(children.length - 1, next));
    const container = track.current;
    const slide = container?.children[bounded] as HTMLElement | undefined;
    if (container && slide)
      container.scrollTo({
        left: slide.offsetLeft,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
    setPosition(bounded);
  }
  return (
    <section
      className="manual-carousel"
      aria-roledescription="băng chuyền thủ công"
      aria-labelledby={`${id}-title`}
    >
      <div className="section-heading">
        <div>
          <h2 id={`${id}-title`}>{title}</h2>
          <p>{description}</p>
        </div>
        <div className="carousel-navigation">
          <button
            type="button"
            className="icon-button"
            aria-label={`Xem trước: ${title}`}
            aria-controls={`${id}-track`}
            disabled={position === 0}
            onClick={() => move(position - 1)}
          >
            <ArrowLeft />
          </button>
          <span aria-live="polite" aria-atomic="true">
            {position + 1} / {children.length}
          </span>
          <button
            type="button"
            className="icon-button"
            aria-label={`Xem tiếp: ${title}`}
            aria-controls={`${id}-track`}
            disabled={position === children.length - 1}
            onClick={() => move(position + 1)}
          >
            <ArrowRight />
          </button>
        </div>
      </div>
      <div
        className="carousel-track"
        id={`${id}-track`}
        ref={track}
        tabIndex={0}
        aria-label={`${title}: dùng phím mũi tên để xem`}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            move(position + (event.key === 'ArrowRight' ? 1 : -1));
          }
        }}
        onScroll={() => {
          const container = track.current;
          if (!container) return;
          const offsets = Array.from(container.children, (child) =>
            Math.abs((child as HTMLElement).offsetLeft - container.scrollLeft),
          );
          const nearest = Math.min(...offsets);
          if (nearest < 2) setPosition(offsets.indexOf(nearest));
        }}
      >
        {children.map((child, index) => (
          <div
            className="carousel-slide"
            role="group"
            aria-roledescription="mục"
            aria-label={`${index + 1} / ${children.length}`}
            key={index}
          >
            {child}
          </div>
        ))}
      </div>
    </section>
  );
}
