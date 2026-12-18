import { expect, it } from 'vitest';
import { cardImages, nextSlideDelay } from '../../src/lib/card-media';

it('uses the published CMS cover and ordered gallery without a slug-based replacement', () => {
  expect(
    cardImages({
      image: '/api/media/cover',
      title: 'Hàn nhôm',
      gallery: [{ src: '/api/media/detail', alt: 'Khung hoàn thiện', credit: 'Owner' }],
    }),
  ).toEqual([
    { src: '/api/media/cover', alt: 'Hàn nhôm' },
    { src: '/api/media/detail', alt: 'Khung hoàn thiện' },
  ]);
  expect(cardImages({ image: '/images/new-cover.jpg', title: 'Đã thay' })[0].src).toBe(
    '/images/new-cover.jpg',
  );
});
it('chooses a fresh independent interval between five and ten seconds', () => {
  expect(nextSlideDelay(() => 0)).toBe(5000);
  expect(nextSlideDelay(() => 0.5)).toBeGreaterThan(5000);
  expect(nextSlideDelay(() => 0.999999)).toBe(10000);
});
