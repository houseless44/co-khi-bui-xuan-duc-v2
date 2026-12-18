'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { Illustration } from './illustration';
import { mediaPlayback } from '@/lib/media-playback';

/** Load only after an intentional hover or explicit activation. */
export function IllustrationVideo({
  src,
  poster,
  title,
  caption,
  activation = 'hover',
}: {
  src: string;
  poster: string;
  title: string;
  caption?: string;
  activation?: 'hover' | 'click';
}) {
  const [active, setActive] = useState(false);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);
  const intent = useRef(false);
  const focusOnActivation = useRef(false);
  const captionId = useId();
  async function play() {
    const video = ref.current;
    if (!video) return;
    await mediaPlayback.play(video);
    if (!intent.current) video.pause();
  }
  useEffect(() => {
    const video = ref.current;
    if (video && focusOnActivation.current) {
      video.focus({ preventScroll: true });
      focusOnActivation.current = false;
    }
    if (active && intent.current && video)
      void mediaPlayback.play(video).then(() => {
        if (!intent.current) video.pause();
      });
    return () => {
      if (video) {
        video.pause();
        mediaPlayback.release(video);
      }
    };
  }, [active]);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pause = () => {
      if (media.matches) ref.current?.pause();
    };
    media.addEventListener('change', pause);
    return () => media.removeEventListener('change', pause);
  }, []);
  return (
    <figure
      className="illustration-video"
      onPointerEnter={(event) => {
        if (
          activation === 'click' ||
          event.pointerType !== 'mouse' ||
          !window.matchMedia('(hover: hover) and (pointer: fine)').matches ||
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
        )
          return;
        intent.current = true;
        setActive(true);
        if (active) void play();
      }}
      onPointerLeave={(event) => {
        if (activation === 'click' || event.pointerType !== 'mouse') return;
        intent.current = false;
        ref.current?.pause();
      }}
    >
      <div className="illustration-video-frame">
        {active && !failed ? (
          <video
            ref={ref}
            src={src}
            poster={poster}
            controls
            muted
            playsInline
            preload="none"
            aria-label={title}
            aria-describedby={captionId}
            tabIndex={0}
            onPlay={() => {
              if (ref.current && !ref.current.paused) mediaPlayback.claim(ref.current);
            }}
            onPause={() => {
              if (ref.current?.paused) mediaPlayback.release(ref.current);
            }}
            onError={() => setFailed(true)}
          />
        ) : (
          <Illustration src={poster} alt={title} width={1280} height={720} loading="lazy" />
        )}
        {!active && !failed && (
          <button
            className="video-play-button"
            type="button"
            onClick={() => {
              focusOnActivation.current = true;
              intent.current = true;
              setActive(true);
            }}
            aria-label={`Xem video: ${title}`}
          >
            <Play aria-hidden="true" size={24} />
            <span>Xem video</span>
          </button>
        )}
      </div>
      <figcaption id={captionId} className="media-caption">
        <strong>{title}</strong>
        <p className="media-context">
          {caption ??
            'Video minh họa công việc cơ khí, không phải hồ sơ thi công thực tế của cơ sở.'}
        </p>
        {failed && (
          <p role="status">
            Không tải được video. Bạn vẫn có thể xem hình minh họa và tiếp tục tìm hiểu nội dung.
          </p>
        )}
      </figcaption>
    </figure>
  );
}
