import type { ContactPrefill, PublicContent } from './types';

export type RequestAudience = 'household' | 'shop' | 'business';

export const requestAudienceLabels: Record<RequestAudience, string> = {
  household: 'Hộ gia đình',
  shop: 'Cửa hàng',
  business: 'Doanh nghiệp',
};

export interface RequestExample {
  id: string;
  audience: RequestAudience;
  serviceId: string;
  title: string;
  need: string;
  description: string;
  image: string;
}

const examples: RequestExample[] = [
  {
    id: 'roof-leak',
    audience: 'household',
    serviceId: 'service-3',
    title: 'Mái tôn bị dột khi trời mưa',
    need: 'Muốn kiểm tra nguyên nhân trước khi trao đổi phương án sửa chữa.',
    description:
      'Tình huống tham khảo: mái tôn có dấu hiệu dột khi trời mưa. Tôi muốn trao đổi về việc kiểm tra hiện trạng và phạm vi xử lý phù hợp. Tôi sẽ bổ sung vị trí bị dột, tình trạng mái và khu vực công trình.',
    image: '/images/service-roof.jpg',
  },
  {
    id: 'new-gate',
    audience: 'household',
    serviceId: 'service-5',
    title: 'Làm cổng phù hợp với mặt tiền',
    need: 'Cần cân nhắc khoảng mở, sự riêng tư và cách sử dụng hằng ngày.',
    description:
      'Tình huống tham khảo: tôi muốn làm cổng cho lối ra vào. Cần trao đổi về kích thước, kiểu mở, mức độ thông thoáng và sự hài hòa với mặt tiền trước khi chọn mẫu.',
    image: '/images/service-gate.jpg',
  },
  {
    id: 'ceiling',
    audience: 'household',
    serviceId: 'service-4',
    title: 'Hoàn thiện trần la phông',
    need: 'Muốn bố trí trần gọn gàng, có tính đến hệ thống phía trên.',
    description:
      'Tình huống tham khảo: tôi muốn trao đổi về trần la phông cho không gian sinh hoạt. Cần làm rõ hiện trạng mái hoặc trần, điều kiện ẩm, chiều cao và vị trí đèn trước khi chọn phương án.',
    image: '/images/service-ceiling.jpg',
  },
  {
    id: 'door-repair',
    audience: 'shop',
    serviceId: 'service-2',
    title: 'Cửa sắt đóng mở khó',
    need: 'Cần kiểm tra hiện trạng, không mặc định chỉ cần hàn lại.',
    description:
      'Tình huống tham khảo: cửa sắt đóng mở không thuận tiện. Tôi muốn trao đổi về việc kiểm tra khung, cánh và vị trí liên kết để xác định phạm vi xử lý phù hợp.',
    image: '/images/service-steel.jpg',
  },
  {
    id: 'fence',
    audience: 'business',
    serviceId: 'service-5',
    title: 'Hàng rào cho không gian bên ngoài',
    need: 'Cân bằng ranh giới, độ thoáng và hình thức tổng thể.',
    description:
      'Tình huống tham khảo: tôi muốn làm hàng rào cho khu vực bên ngoài. Cần trao đổi về chiều dài dự kiến, nền hoặc trụ hiện có, độ thoáng và mong muốn về hình thức.',
    image: '/images/project-gate.jpg',
  },
  {
    id: 'carport',
    audience: 'business',
    serviceId: 'service-3',
    title: 'Mái che cho khoảng để xe',
    need: 'Muốn xem xét thoát nước, lấy sáng và không gian sử dụng.',
    description:
      'Tình huống tham khảo: tôi muốn làm mái che cho khoảng để xe. Cần trao đổi về diện tích, vị trí thoát nước, điều kiện liên kết và chiều cao sử dụng trước khi thống nhất phương án.',
    image: '/images/project-roof.jpg',
  },
];

const feedback = [
  {
    id: 'feedback-roof',
    serviceId: 'service-3',
    context: 'Tìm hiểu sửa mái tôn',
    quote:
      'Tôi muốn được hỏi rõ vị trí dột và hiện trạng mái, thay vì nhận ngay một phương án sửa chữa khi chưa kiểm tra.',
  },
  {
    id: 'feedback-gate',
    serviceId: 'service-5',
    context: 'Tham khảo cửa cổng và hàng rào',
    quote:
      'Tôi cần nhìn hình minh họa để diễn đạt kiểu dáng, rồi trao đổi thêm về kích thước và cách sử dụng của nhà mình.',
  },
  {
    id: 'feedback-ceiling',
    serviceId: 'service-4',
    context: 'Chuẩn bị yêu cầu trần la phông',
    quote:
      'Biết cần mô tả chiều cao và điều kiện ẩm giúp tôi chuẩn bị câu hỏi cụ thể hơn trước khi liên hệ.',
  },
  {
    id: 'feedback-steel',
    serviceId: 'service-2',
    context: 'Trao đổi hạng mục sắt',
    quote:
      'Tôi muốn kiểm tra và sửa lại nội dung yêu cầu trước khi gửi, nhất là phần mô tả hiện trạng cửa.',
  },
  {
    id: 'feedback-aluminium',
    serviceId: 'service-1',
    context: 'Tìm hiểu gia công nhôm',
    quote:
      'Tôi chưa biết chính xác loại nhôm. Điều tôi cần là hướng dẫn thông tin phải kiểm tra thêm, không phải một cam kết từ mô tả ngắn.',
  },
];

const approvedTopics: Record<string, readonly [string, string]> = {
  'service-1': ['han-nhom', 'Hàn nhôm'],
  'service-2': ['han-sat', 'Hàn sắt'],
  'service-3': ['mai-ton', 'Mái tôn & sửa mái dột'],
  'service-4': ['tran-la-phong', 'Trần la phông'],
  'service-5': ['cua-cong-hang-rao', 'Cửa, cổng & hàng rào'],
};

// Samples are curated for these topics, not arbitrary replacement services with reused IDs.
function matchesApprovedTopic(service: PublicContent) {
  const topic = approvedTopics[service.id];
  return service.kind === 'service' && topic?.[0] === service.slug && topic[1] === service.title;
}

export function requestExamplesForServices(services: PublicContent[]): RequestExample[] {
  const ids = new Set(services.filter(matchesApprovedTopic).map((service) => service.id));
  return examples
    .filter((example) => ids.has(example.serviceId))
    .map((example) => ({ ...example }));
}

export function feedbackForServices(services: PublicContent[]) {
  const ids = new Set(services.filter(matchesApprovedTopic).map((service) => service.id));
  return feedback.filter((item) => ids.has(item.serviceId)).map((item) => ({ ...item }));
}

export function createScenarioPrefill(
  id: string,
  services: PublicContent[],
): ContactPrefill | undefined {
  const example = requestExamplesForServices(services).find((item) => item.id === id);
  if (!example) return;
  const service = services.find((item) => item.id === example.serviceId)!;
  return {
    serviceId: service.id,
    serviceRevision: service.revision,
    description: example.description,
  };
}
