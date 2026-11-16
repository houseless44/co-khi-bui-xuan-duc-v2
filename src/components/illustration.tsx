'use client';

import Image, { type ImageProps } from 'next/image';
import { useState } from 'react';

/** CMS media uses its original route: no shared optimizer cache for private assets. */
export function Illustration({ src, alt, ...props }: ImageProps) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const source = String(src);
  return (
    <Image
      {...props}
      alt={
        failedSource === source && alt
          ? 'Ảnh minh họa nghề cơ khí thay thế khi ảnh gốc không tải được'
          : alt
      }
      src={failedSource === source ? '/images/workshop.jpg' : src}
      unoptimized
      onError={() => setFailedSource(source)}
    />
  );
}
