'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pause, Play } from 'lucide-react';
import { Illustration } from './illustration';
import { nextSlideDelay } from '@/lib/card-media';
import './card-slideshow.css';

const motionPreference = '(prefers-reduced-motion: reduce)';
function subscribeMotionPreference(notify: () => void) {
  const preference = window.matchMedia(motionPreference);
  preference.addEventListener('change', notify);
  return () => preference.removeEventListener('change', notify);
}
const reducedSnapshot = () => window.matchMedia(motionPreference).matches;
const serverReducedSnapshot = () => true;

export function CardSlideshow({
  images,
  href,
  title,
  className = 'card-image',
  number,
}: {
  images: { src: string; alt: string }[];
  href: string;
  title: string;
  className?: string;
  number?: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(false);
  const [visibilityEpoch, setVisibilityEpoch] = useState(0);
  const reduced = useSyncExternalStore(
    subscribeMotionPreference,
    reducedSnapshot,
    serverReducedSnapshot,
  );
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new IntersectionObserver((entries) => setInView(entries[0].isIntersecting), {
      threshold: 0.15,
    });
    observer.observe(element);
    const visibility = () => setVisibilityEpoch((epoch) => epoch + 1);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  useEffect(() => {
    if (images.length < 2 || paused || hovered || focused || !inView || reduced || document.hidden)
      return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(async () => {
        const next = (current + 1) % images.length;
        const preload = new window.Image();
        preload.src = images[next].src;
        try {
          await preload.decode();
          if (active) setCurrent(next);
        } catch {
          if (active) schedule();
        }
      }, nextSlideDelay());
    };
    schedule();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [images, current, paused, hovered, focused, inView, reduced, visibilityEpoch]);
  if (!images.length) return null;
  return (
    <div
      ref={container}
      className={`${className} card-slideshow`}
      data-current={current + 1}
      data-image-count={images.length}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <Link href={href} className="card-slide-link" aria-hidden="true" tabIndex={-1}>
        <AnimatePresence initial={false}>
          <motion.div
            key={images[current].src}
            className="card-slide"
            initial={reduced ? false : { x: '100%' }}
            animate={{ x: 0 }}
            exit={reduced ? undefined : { x: '-100%' }}
            transition={{ duration: reduced ? 0 : 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <Illustration
              src={images[current].src}
              alt=""
              width={900}
              height={640}
              loading="lazy"
            />
          </motion.div>
        </AnimatePresence>
      </Link>
      {number !== undefined && (
        <span className="card-number">{String(number).padStart(2, '0')}</span>
      )}
      {images.length > 1 && !reduced && (
        <button
          type="button"
          className="card-slide-toggle"
          aria-label={`${paused ? 'Phát ảnh' : 'Tạm dừng ảnh'}: ${title}`}
          aria-pressed={paused}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}
