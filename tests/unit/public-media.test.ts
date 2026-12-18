import { expect, it } from 'vitest';
import { publicCover } from '../../src/lib/public-media';
it('separates known shared CMS photos without changing a newly uploaded cover', () => {
  const old = '/api/media/6c932c11-73ac-492b-8636-8d344ad59112';
  expect(publicCover('service', 'han-nhom', old, 'Khung').src).toBe(
    '/images/product-aluminium-cover.webp',
  );
  expect(publicCover('article', 'chuan-bi-thong-tin-han', old, 'Khung').src).toBe(
    '/images/news-welding-cover.webp',
  );
  expect(publicCover('service', 'han-nhom', '/api/media/new-upload', 'Ảnh mới').src).toBe(
    '/api/media/new-upload',
  );
});
it('uses descriptive captions without inventing a project date or author', () => {
  const cover = publicCover(
    'article',
    'trao-doi-lua-chon-mai-che',
    '/api/media/033550b5-1c0f-406a-9fe6-fcd3f64df26d',
    'Mái',
  );
  expect(cover.alt).not.toMatch(/Owner|Pexels|dự án.*ngày|Ảnh minh họa/);
});
