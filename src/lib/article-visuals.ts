type Visual = { src: string; alt: string };
const visuals: Record<string, { card: Visual; inline: Visual }> = {
  'chuan-bi-thong-tin-han': {
    card: {
      src: '/images/news/welding-card.webp',
      alt: 'Tủ và hộp dụng cụ kim loại với các ngăn lưu trữ',
    },
    inline: {
      src: '/images/news/welding-body.webp',
      alt: 'Chi tiết bộ dụng cụ: góc tham khảo về kích thước và cách lắp ghép',
    },
  },
  'trao-doi-lua-chon-mai-che': {
    card: {
      src: '/images/news/roofing-card.webp',
      alt: 'Mặt mái lợp và các đường liên kết tại mép công trình',
    },
    inline: {
      src: '/images/news/roofing-body.webp',
      alt: 'Góc nhìn mép tấm lợp và khoảng che phủ phía dưới',
    },
  },
  'ghi-nhan-dau-hieu-mai-dot': {
    card: {
      src: '/images/news/leak-card.webp',
      alt: 'Bề mặt mái cũ với các vị trí xuống màu cần quan sát',
    },
    inline: {
      src: '/images/news/leak-body.webp',
      alt: 'Góc tiếp giáp mái che với tường bên ngoài',
    },
  },
  'chuan-bi-lam-tran-la-phong': {
    card: {
      src: '/images/news/ceiling-card.webp',
      alt: 'Bố cục trần và hệ đèn trong không gian nội thất',
    },
    inline: { src: '/images/news/ceiling-body.webp', alt: 'Bố trí đèn theo các đường và ô trần' },
  },
  'cong-hang-rao-hop-khong-gian': {
    card: {
      src: '/images/news/gate-card.webp',
      alt: 'Cổng thanh kim loại trong khoảng mở dạng vòm',
    },
    inline: {
      src: '/images/news/gate-body.webp',
      alt: 'Cổng và lối đi: khoảng mở, mặt sàn và tầm nhìn',
    },
  },
  'gui-yeu-cau-tu-van-ro-rang': {
    card: {
      src: '/images/news/preparation-card.webp',
      alt: 'Bản vẽ, bút và thước đo để chuẩn bị thông tin hạng mục',
    },
    inline: {
      src: '/images/news/preparation-body.webp',
      alt: 'Thước cuộn và mặt đo: ghi lại kích thước dự kiến trước khi trao đổi',
    },
  },
};
export function articleVisuals(slug: string) {
  return Object.hasOwn(visuals, slug) ? visuals[slug] : undefined;
}
