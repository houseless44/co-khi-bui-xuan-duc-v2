// Owner-confirmed project information, 10/11/2026. Not evidence of a live business.
const address = 'ĐT76, Cồn Tiên, Quảng Trị, Việt Nam';
export const businessProfile = {
  name: 'Cơ khí Bùi Xuân Đức',
  address,
  // Owner confirmed 17/12/2026; do not infer a list of neighbouring communes.
  serviceArea:
    'Chỉ nhận tại xã Cồn Tiên và một số xã lân cận xã Cồn Tiên, Quảng Trị; không nhận sang tỉnh khác hoặc nơi quá xa. Xã lân cận cụ thể cần cơ sở xác nhận.',
  // Google Maps URLs need no API key; no unverified coordinates or Place ID.
  // https://developers.google.com/maps/documentation/urls/get-started
  mapsSearchHref: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
  phone: '0827896494',
  phoneHref: 'tel:+84827896494',
  facebook: 'https://www.facebook.com/groups/1854249662592518',
} as const;

export const processSteps = [
  {
    title: 'Lắng nghe nhu cầu',
    body: 'Bạn chia sẻ hạng mục cần làm, khu vực và điều đang muốn cải thiện. Ảnh hiện trạng hoặc kích thước dự kiến giúp cuộc trao đổi rõ ràng hơn; chưa có bản vẽ vẫn có thể bắt đầu tư vấn.',
  },
  {
    title: 'Làm rõ hiện trạng',
    body: 'Cùng xác định mục đích sử dụng, điều kiện vị trí lắp đặt và những phần cần kiểm tra thêm. Nếu cần khảo sát, thời điểm và cách tiếp cận công trình phải được trao đổi trực tiếp.',
  },
  {
    title: 'Trao đổi phương án',
    body: 'Vật liệu, kiểu dáng, phạm vi công việc và các điều kiện liên quan được làm rõ trước khi thống nhất. Chi phí, thời gian và điều kiện bảo hành chỉ được xác nhận khi có đủ thông tin.',
  },
  {
    title: 'Thống nhất trước khi thực hiện',
    body: 'Khách kiểm tra lại nội dung đã trao đổi và các yêu cầu cụ thể. Một yêu cầu gửi trên website là bước bắt đầu liên hệ, chưa phải đơn đặt hàng hoặc lịch thi công được xác nhận.',
  },
];

export const generalFaqs = [
  {
    question: 'Chưa có bản vẽ hoặc kích thước chính xác, tôi có thể hỏi tư vấn không?',
    answer:
      'Có. Bạn có thể bắt đầu bằng cách mô tả công việc, không gian sử dụng và điều đang gặp phải. Kích thước sơ bộ, hình hiện trạng hoặc mẫu tham khảo giúp làm rõ nhu cầu; số liệu cuối cùng vẫn cần được kiểm tra trước khi thực hiện.',
  },
  {
    question: 'Website có báo giá hoặc xác nhận lịch thi công ngay không?',
    answer:
      'Không. Biểu mẫu và trợ lý dịch vụ hỗ trợ ghi nhận nhu cầu ban đầu. Phương án, chi phí, thời gian và điều kiện liên quan cần được người tư vấn trao đổi trực tiếp sau khi có đủ thông tin.',
  },
  {
    question: 'Tôi nên chuẩn bị gì trước khi liên hệ?',
    answer:
      'Bạn nên nêu loại hạng mục, vấn đề cần giải quyết và mong muốn sử dụng. Có thể bổ sung khu vực, thời gian dự kiến, kích thước sơ bộ hoặc ảnh hiện trạng khi trao đổi trực tiếp. Không cần cung cấp thông tin nhạy cảm hay hồ sơ cá nhân.',
  },
  {
    question: 'Hình ảnh và video trên website có phải công trình đã thi công không?',
    answer:
      'Đây là media minh họa để khách hình dung hạng mục và cách sử dụng không gian. Chúng không phải hồ sơ công trình, nhân sự hay thiết bị thực tế của cơ sở; mẫu tham khảo cũng chưa phải phương án phù hợp cho mọi vị trí.',
  },
  {
    question: 'Thông tin trong biểu mẫu được dùng như thế nào?',
    answer:
      'Thông tin bạn chủ động gửi được dùng để tiếp nhận và trao đổi về nhu cầu tư vấn. Bạn có thể sửa nội dung trước khi gửi. Chatbot không tự gửi yêu cầu, không tự lưu toàn bộ hội thoại và không xác nhận công việc thay cho cơ sở.',
  },
];
