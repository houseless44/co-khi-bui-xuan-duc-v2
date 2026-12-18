/** Presentation-only allocation for known legacy duplicates; never overrides a new CMS upload.
 * Sources/licenses stay in public/media-sources.md, never fabricated as completed work. */
const replacements = [
  [
    'service',
    'han-nhom',
    '6c932c11-73ac-492b-8636-8d344ad59112',
    'product-aluminium-cover.webp',
    'Mẫu khung cửa với mặt cắt và các vị trí liên kết.',
  ],
  [
    'service',
    'han-sat',
    'a79d9d3a-b89c-44b6-a175-cc9a06442b02',
    'product-steel-cover.webp',
    'Ghế sân vườn có khung và đường nét kim loại trang trí.',
  ],
  [
    'article',
    'chuan-bi-thong-tin-han',
    '6c932c11-73ac-492b-8636-8d344ad59112',
    'news-welding-cover.webp',
    'Ghế khung kim loại: bố cục thanh, lưng tựa và mặt ngồi.',
  ],
  [
    'article',
    'trao-doi-lua-chon-mai-che',
    '033550b5-1c0f-406a-9fe6-fcd3f64df26d',
    'service-roof.jpg',
    'Bề mặt tấm lợp và hướng thoát nước.',
  ],
  [
    'article',
    'chuan-bi-lam-tran-la-phong',
    '19c55e40-9b8e-41f9-96f3-50c237a98be1',
    'service-ceiling.jpg',
    'Bố cục trần và các vị trí chiếu sáng.',
  ],
  [
    'article',
    'cong-hang-rao-hop-khong-gian',
    '3131091e-a871-4e98-b9dd-9d3b2dc5066a',
    'project-gate.jpg',
    'Kiểu dáng cổng và khoảng mở sử dụng.',
  ],
] as const;
export function publicCover(kind: 'service' | 'article', slug: string, src: string, alt: string) {
  const rule = replacements.find(
    (r) => r[0] === kind && r[1] === slug && src === `/api/media/${r[2]}`,
  );
  return rule ? { src: `/images/${rule[3]}`, alt: rule[4] } : { src, alt };
}
