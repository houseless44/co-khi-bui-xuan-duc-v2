import type { GalleryImage } from './gallery';

export function cardImages(content: {
  image: string;
  title: string;
  imageAlt?: string;
  gallery?: GalleryImage[];
}) {
  return [
    { src: content.image, alt: content.imageAlt || content.title },
    ...(content.gallery ?? []).map(({ src, alt }) => ({ src, alt })),
  ].filter(
    (image, index, images) =>
      image.src && images.findIndex((other) => other.src === image.src) === index,
  );
}

export function nextSlideDelay(random = Math.random) {
  return 5000 + Math.floor(random() * 5001);
}
