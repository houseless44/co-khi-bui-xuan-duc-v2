'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useAnimate, useReducedMotion } from 'motion/react';

const targets = [
  '.hero-content h1',
  '.hero-content > p',
  '.hero-actions',
  '.page-intro h1',
  '.page-intro-copy > p',
  '.context-scene',
  '.section-heading',
  '.service-card',
  '.project-card',
  '.editorial-item',
  '.process-step',
  '.about-copy',
  '.inspiration-copy',
  '.contact-copy',
  '.service-detail-section',
  '.guide-card',
  '.guide-detail',
  '.location-copy',
  '.location-search-panel',
].join(',');

/** All content is visible in SSR. Animation is a scoped, reversible enhancement. */
export function MotionSystem({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [scope, animate] = useAnimate<HTMLElement>();
  const reduced = useReducedMotion();

  useEffect(() => {
    const root = document.getElementById('main-content');
    if (!root) return;
    if (reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.dataset.motionSystem = 'reduced';
      return;
    }
    if (!('IntersectionObserver' in window)) {
      root.dataset.motionSystem = 'unsupported';
      return;
    }
    root.dataset.motionSystem = 'ready';
    let disposed = false;
    const active = new Map<HTMLElement, { stop: () => void; restore: () => void }>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || disposed) continue;
          const element = entry.target as HTMLElement;
          observer.unobserve(element);
          const original = {
            transform: element.style.transform,
            opacity: element.style.opacity,
            willChange: element.style.willChange,
          };
          const restore = () => {
            element.style.transform = original.transform;
            element.style.opacity = original.opacity;
            element.style.willChange = original.willChange;
            active.delete(element);
          };
          try {
            const siblings = Array.from(element.parentElement?.children ?? []);
            const stagger = Math.min(Math.max(siblings.indexOf(element), 0), 2) * 0.06;
            element.style.willChange = 'transform, opacity';
            element.dataset.motionState = 'running';
            const control = animate(
              element,
              { opacity: [0.96, 1], transform: ['translateY(14px)', 'translateY(0px)'] },
              { duration: 0.48, delay: stagger, ease: [0.22, 1, 0.36, 1] },
            );
            active.set(element, { stop: () => control.stop(), restore });
            Promise.resolve(control)
              .then(() => {
                restore();
                if (!disposed) element.dataset.motionState = 'complete';
              })
              .catch(() => {
                restore();
                element.dataset.motionState = 'fallback';
              });
          } catch {
            restore();
            element.dataset.motionState = 'fallback';
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' },
    );

    // A parent and its nested children must never receive competing transforms.
    for (const element of root.querySelectorAll<HTMLElement>(targets)) {
      if (element.parentElement?.closest(targets)) continue;
      observer.observe(element);
    }
    return () => {
      disposed = true;
      observer.disconnect();
      for (const animation of [...active.values()]) {
        animation.stop();
        animation.restore();
      }
    };
  }, [animate, pathname, reduced, scope]);

  return (
    <main id="main-content" ref={scope}>
      {children}
    </main>
  );
}
