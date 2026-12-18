type Visual = { src: string; alt: string };
const images: Record<string, { card: Visual; detail: Visual }> = {
  'tran-la-phong': {
    card: {
      src: '/images/services/ceiling-card.webp',
      alt: 'Bố cục trần sáng màu và khoảng lấy sáng',
    },
    detail: {
      src: '/images/services/ceiling-detail.webp',
      alt: 'Các thanh trần song song và vị trí đèn chiếu sáng',
    },
  },
  'mai-ton': {
    card: { src: '/images/services/roof-card.webp', alt: 'Hình khối mái và mặt bao che kim loại' },
    detail: {
      src: '/images/services/roof-detail.webp',
      alt: 'Nước mưa chảy tại mép tấm lợp, góc tham khảo về thoát nước',
    },
  },
  'han-sat': {
    card: {
      src: '/images/products/steel-card.webp',
      alt: 'Tủ kim loại nhiều ngăn kéo để sắp xếp chi tiết',
    },
    detail: {
      src: '/images/products/steel-detail.webp',
      alt: 'Xe đẩy một bánh với thùng, khung và tay cầm',
    },
  },
  'han-nhom': {
    card: {
      src: '/images/products/aluminium-card.webp',
      alt: 'Thang gấp và các bậc kim loại trong không gian hoàn thiện',
    },
    detail: {
      src: '/images/services/window-detail.webp',
      alt: 'Bố cục ô cửa và các thanh chia khung',
    },
  },
  'cua-cong-hang-rao': {
    card: {
      src: '/images/services/gate-card.webp',
      alt: 'Cửa cổng kim loại và phần mái che lối vào',
    },
    detail: {
      src: '/images/services/gate-detail.webp',
      alt: 'Đường nét cổng sắt trang trí và không gian phía sau',
    },
  },
};
export function serviceVisuals(slug: string) {
  return Object.hasOwn(images, slug) ? images[slug] : undefined;
}
