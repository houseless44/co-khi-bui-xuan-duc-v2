import cmsMedia from './owner-cms-media.json';

/** Owner-supplied work footage. Personal/event material is deliberately excluded.
 * These static presentation assets do not replace or mutate CMS publications. */
export interface OwnerPhoto {
  id: string;
  src: string;
  caption: string;
  group: 'workshop' | 'shutters' | 'ceilings' | 'roofing';
}
export interface OwnerVideo {
  id: string;
  src: string;
  poster: string;
  title: string;
  caption: string;
  group: 'roofing' | 'ceilings';
}
const photo = (id: string, group: OwnerPhoto['group'], caption: string): OwnerPhoto => ({
  id,
  group,
  caption,
  src: `/images/owner/${id.toLowerCase()}.webp`,
});
export const ownerPhotos: OwnerPhoto[] = [
  photo('P2', 'workshop', 'Các khung kim loại được tập kết trong xưởng.'),
  photo('P3', 'workshop', 'Góc xưởng với khung và thanh kim loại chờ gia công.'),
  photo('P5', 'shutters', 'Cửa cuốn nhìn gần: nan cửa, ray bên và phần mái phía trên.'),
  photo('P7', 'shutters', 'Góc nhìn dọc dãy cửa cuốn và mái che mặt tiền.'),
  photo('P6', 'ceilings', 'Trần sáng màu với đường viền trang trí và cụm đèn giữa phòng.'),
  photo('P8', 'ceilings', 'Bề mặt trần vân gỗ, đường viền và các vị trí đèn âm.'),
  photo('P9', 'ceilings', 'Các ô trần có hoa văn và nẹp phân chia.'),
  photo('P10', 'roofing', 'Hệ thanh khung mái đang lắp dựng, nhìn dọc theo đỉnh mái.'),
  photo('P11', 'roofing', 'Người thợ bên hệ khung mái; phía dưới còn các viên lợp được tập kết.'),
  photo('P12', 'roofing', 'Khung kim loại và vật liệu lợp được bố trí trên mái.'),
  photo('P13', 'roofing', 'Thao tác tại mép mái, với thang tiếp cận từ bên dưới.'),
  photo('P14', 'roofing', 'Người thợ thao tác trên bề mặt mái lợp màu nâu.'),
  photo('P18', 'roofing', 'Các bó thanh kim loại được tập kết trên mặt sàn trước khi lắp dựng.'),
  photo('P20', 'roofing', 'Góc nhìn dọc hệ khung mái đang lắp dựng lúc chiều muộn.'),
  photo('P21', 'roofing', 'Một góc khác của hệ khung mái, có dụng cụ và thanh rời trên sàn.'),
];
const video = (
  id: string,
  group: OwnerVideo['group'],
  title: string,
  caption: string,
): OwnerVideo => ({
  id,
  group,
  title,
  caption,
  src: `/video/owner/${id.toLowerCase()}.mp4`,
  poster: `/images/owner/${id.toLowerCase()}-poster.webp`,
});
export const ownerVideos: OwnerVideo[] = [
  video(
    'V1',
    'roofing',
    'Bên trong hệ khung mái',
    'Quan sát các thanh khung và mặt dưới phần mái đã lợp.',
  ),
  video(
    'V2',
    'roofing',
    'Góc nhìn khung mái từ sàn',
    'Phần được chọn tập trung vào hệ thanh mái và mặt sàn thi công.',
  ),
  video(
    'V3',
    'roofing',
    'Đưa vật liệu lên cao',
    'Thiết bị nâng di chuyển một kiện vật liệu từ xe lên phía mái.',
  ),
  video(
    'V4',
    'roofing',
    'Khung mái và phần đang lợp',
    'Các góc quay thể hiện thanh khung còn hở và bề mặt lợp màu đỏ.',
  ),
  video(
    'V5',
    'roofing',
    'Chuẩn bị các bó thanh kim loại',
    'Đoạn đầu ghi lại vật tư tập kết trên sàn trước khi lắp dựng.',
  ),
  video(
    'V6',
    'roofing',
    'Chuẩn bị khung trên sàn mái',
    'Góc quay tập trung vào hệ thanh đang dựng và vật tư xung quanh.',
  ),
  video(
    'V7',
    'ceilings',
    'Thi công phần trần bên trong',
    'Quan sát giàn thao tác, khung và các tấm trần đang lắp.',
  ),
  video(
    'V8',
    'roofing',
    'Quan sát công đoạn lợp mái',
    'Các thanh khung và phần mái đã lợp được ghi lại trong cùng đoạn quay.',
  ),
  video(
    'V9',
    'roofing',
    'Toàn cảnh mái lợp màu đỏ',
    'Góc quay bên ngoài cho thấy hình khối mái; tường công trình còn đang hoàn thiện.',
  ),
];
export function mediaForService(slug: string) {
  return {
    photos: slug === 'tran-la-phong' ? ownerPhotos.filter((p) => p.id === 'P9') : [],
    videos: [] as OwnerVideo[],
  };
}

/** Exact upload provenance, never infer ownership from an arbitrary media URL. */
export function mediaPhoto(src: string) {
  const uploaded = cmsMedia.find((item) => item.url === src);
  return ownerPhotos.find((photo) => photo.src === src || photo.id === uploaded?.sourceId);
}

export function photoForGuide(slug: string) {
  const sources = new Map([
    ['chuan-bi-thong-tin-han', 'P2'],
    ['trao-doi-lua-chon-mai-che', 'P10'],
    ['ghi-nhan-dau-hieu-mai-dot', 'P12'],
    ['cong-hang-rao-hop-khong-gian', 'P2'],
    ['chuan-bi-lam-tran-la-phong', 'P8'],
    ['gui-yeu-cau-tu-van-ro-rang', 'P18'],
  ]);
  return ownerPhotos.find((photo) => photo.id === sources.get(slug));
}
