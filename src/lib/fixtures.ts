import type { ContentDraft, ContentRecord, PublicContent } from './types';

const date = '2026-11-09T00:00:00.000Z';
const serviceDrafts: ContentDraft[] = [
  {
    title: 'Hàn nhôm',
    slug: 'han-nhom',
    category: 'Gia công',
    summary: 'Gia công hạng mục nhôm theo nhu cầu và điều kiện sử dụng.',
    description:
      'Tiếp nhận nhu cầu về hạng mục nhôm để trao đổi kích thước, mục đích sử dụng và yêu cầu hoàn thiện. Phạm vi vật liệu và phương án thực hiện cần được tư vấn trực tiếp.',
    image: '/images/service-aluminium.jpg',
    scope: [
      'Trao đổi yêu cầu hạng mục',
      'Ghi nhận kích thước dự kiến',
      'Chuyển nhu cầu để tư vấn trực tiếp',
    ],
  },
  {
    title: 'Hàn sắt',
    slug: 'han-sat',
    category: 'Gia công',
    summary: 'Tiếp nhận hạng mục sắt cho nhà ở và không gian kinh doanh.',
    description:
      'Khách hàng có thể mô tả hạng mục sắt cần gia công. Yêu cầu được ghi nhận để trao đổi về kích thước, vị trí và điều kiện thực hiện trước khi xác định phương án.',
    image: '/images/service-steel.jpg',
    scope: [
      'Gia công hạng mục sắt',
      'Tiếp nhận mô tả hiện trạng',
      'Tư vấn theo nhu cầu đã ghi nhận',
    ],
  },
  {
    title: 'Mái tôn & sửa mái dột',
    slug: 'mai-ton',
    category: 'Thi công',
    summary: 'Tiếp nhận nhu cầu mái tôn mới và sửa chữa tình trạng mái bị dột.',
    description:
      'Tiếp nhận nhu cầu mái tôn và sửa chữa mái bị dột. Cần làm rõ khu vực, hiện trạng mái và thời gian mong muốn trước khi trao đổi phương án thực hiện. Chưa đủ thông tin để khẳng định nguyên nhân dột hoặc phương án sửa chữa.',
    image: '/images/service-roof.jpg',
    scope: ['Nhu cầu mái tôn', 'Sửa chữa mái tôn bị dột', 'Ghi nhận hiện trạng trước khi tư vấn'],
  },
  {
    title: 'Trần la phông',
    slug: 'tran-la-phong',
    category: 'Hoàn thiện',
    summary: 'Giải pháp trần phù hợp với nhu cầu sử dụng của từng không gian.',
    description:
      'Tiếp nhận mô tả không gian và mong muốn về hạng mục trần la phông. Chủ cơ sở sẽ trao đổi thêm để làm rõ vật liệu, điều kiện hiện trạng và phạm vi công việc.',
    image: '/images/service-ceiling.jpg',
    scope: [
      'Ghi nhận không gian sử dụng',
      'Trao đổi nhu cầu hoàn thiện trần',
      'Xác nhận phạm vi với người tư vấn',
    ],
  },
  {
    title: 'Cửa, cổng & hàng rào',
    slug: 'cua-cong-hang-rao',
    category: 'Gia công',
    summary: 'Gia công cửa, cổng và hàng rào theo yêu cầu của công trình.',
    description:
      'Tiếp nhận nhu cầu gia công cửa, cổng và hàng rào. Kích thước, kiểu dáng, vật liệu và điều kiện thực hiện được làm rõ trước khi thống nhất công việc.',
    image: '/images/service-gate.jpg',
    scope: ['Gia công cửa', 'Gia công cổng', 'Gia công hàng rào'],
  },
];

const projectDrafts: ContentDraft[] = [
  {
    title: 'Không gian mái che dân dụng',
    slug: 'mai-che-dan-dung',
    category: 'Mái tôn',
    summary: 'Tham khảo cách tổ chức mái che cho không gian sinh hoạt.',
    description:
      'Hình ảnh minh họa phục vụ tham khảo bố cục và nhu cầu sử dụng. Không phải bằng chứng về công trình thực tế của cơ sở.',
    image: '/images/project-roof.jpg',
    scope: [],
  },
  {
    title: 'Hạng mục cửa & khung sắt',
    slug: 'cua-khung-sat',
    category: 'Cửa & cổng',
    summary: 'Gợi ý hình dung hạng mục gia công cho lối vào và mặt tiền.',
    description:
      'Nội dung và hình ảnh minh họa cho đồ án. Vật liệu, kích thước và phương án thực hiện cần được trao đổi riêng.',
    image: '/images/project-gate.jpg',
    scope: [],
  },
  {
    title: 'Chi tiết gia công kim loại',
    slug: 'gia-cong-kim-loai',
    category: 'Gia công',
    summary: 'Tham khảo công việc và bề mặt hoàn thiện trong gia công.',
    description:
      'Ảnh minh họa nghề cơ khí; không thể hiện lịch sử thi công, nhân sự hoặc thiết bị thực tế của cơ sở.',
    image: '/images/project-metal.jpg',
    scope: [],
  },
];

function record(kind: 'service' | 'project', draft: ContentDraft, index: number): ContentRecord {
  const id = `${kind}-${index + 1}`;
  const published: PublicContent = {
    ...structuredClone(draft),
    id,
    kind,
    revision: 1,
    publishedAt: date,
  };
  return {
    id,
    kind,
    draft: structuredClone(draft),
    published,
    visibility: 'published',
    deletedAt: null,
    version: 1,
    updatedAt: date,
  };
}

export function initialContent(): ContentRecord[] {
  return [
    ...serviceDrafts.map((draft, i) => record('service', draft, i)),
    ...projectDrafts.map((draft, i) => record('project', draft, i)),
  ];
}

export const publicServiceFixtures = initialContent()
  .filter((r) => r.kind === 'service')
  .map((r) => r.published!);
