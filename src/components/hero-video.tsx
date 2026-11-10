'use client';
import { useEffect, useRef, useState } from 'react';
import { Illustration as Image } from '@/components/illustration';
import { Pause, Play } from 'lucide-react';
import { mediaPlayback } from '@/lib/media-playback';
export function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktop = window.matchMedia('(min-width: 800px)');
    const video = ref.current;
    if (!video) return;
    const sync = () => {
      if (media.matches || !desktop.matches) {
        video.pause();
        setPlaying(false);
      } else {
        if (!video.getAttribute('src')) video.src = '/video/workshop.mp4';
        void mediaPlayback.play(video, true).then(setPlaying);
      }
    };
    const timer = window.setTimeout(sync, 1200);
    media.addEventListener('change', sync);
    desktop.addEventListener('change', sync);
    return () => {
      window.clearTimeout(timer);
      media.removeEventListener('change', sync);
      desktop.removeEventListener('change', sync);
      video.pause();
      mediaPlayback.release(video);
    };
  }, []);
  async function toggle() {
    if (!ref.current) return;
    if (playing) {
      ref.current.pause();
      setPlaying(false);
    } else {
      try {
        if (!ref.current.getAttribute('src')) ref.current.src = '/video/workshop.mp4';
        setPlaying(await mediaPlayback.play(ref.current));
      } catch {
        setFailed(true);
      }
    }
  }
  return (
    <>
      <div className="hero-media" aria-hidden="true">
        <Image
          src="/images/workshop.jpg"
          width={1800}
          height={1100}
          unoptimized
          alt=""
          fetchPriority="high"
        />
        {!failed && (
          <video
            ref={ref}
            muted
            loop
            playsInline
            preload="none"
            poster="/images/workshop.jpg"
            onPlay={() => {
              if (ref.current && !ref.current.paused) mediaPlayback.claim(ref.current);
              setPlaying(true);
            }}
            onPause={() => {
              if (ref.current?.paused) {
                mediaPlayback.release(ref.current);
                setPlaying(false);
              }
            }}
            onError={() => setFailed(true)}
          />
        )}
      </div>
      {!failed && (
        <button
          className="video-control"
          onClick={toggle}
          aria-label={playing ? 'Tạm dừng video nền' : 'Phát video nền'}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
          <span>{playing ? 'Dừng chuyển động' : 'Phát video'}</span>
        </button>
      )}
    </>
  );
}
