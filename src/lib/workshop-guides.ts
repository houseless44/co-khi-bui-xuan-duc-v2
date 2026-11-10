import type { PublicContent } from './types';

interface GuideParagraph {
  heading: string;
  body: string;
}

export interface WorkshopGuide {
  slug: string;
  title: string;
  image: string;
  imageAlt: string;
  excerpt: string;
  serviceSlug?: string;
  details: readonly GuideParagraph[];
}

/** Static educational copy, deliberately separate from CMS publications and chatbot knowledge. */
export const workshopGuides: readonly WorkshopGuide[] = [
  {
    slug: 'chuan-bi-thong-tin-han',
    title: 'Cần chuẩn bị gì khi trao đổi về hàn nhôm, hàn sắt?',
    image: '/images/service-aluminium.jpg',
    imageAlt: 'Khung nhôm dùng minh họa cho việc mô tả hạng mục cần gia công',
    excerpt:
      'Bắt đầu từ công dụng, hiện trạng và điều bạn muốn cải thiện, thay vì tự chọn một phương pháp hàn.',
    serviceSlug: 'han-nhom',
    details: [
      {
        heading: 'Mô tả hạng mục trước, xác định vật liệu sau',
        body: 'Hãy cho biết đó là khung cửa, chi tiết rời hay bộ phận đang lắp cố định; dùng trong nhà hay ngoài trời. Nếu có thông tin vật liệu từ nhà sản xuất, bạn có thể chuẩn bị để trao đổi. Khi chưa biết loại nhôm hoặc sắt, cứ ghi rõ là chưa xác định: màu sắc hay bề ngoài không đủ để lựa chọn cách xử lý.',
      },
      {
        heading: 'Nêu rõ kết quả mong muốn',
        body: 'Gia công mới, nối một chi tiết hay xem xét vị trí hư hỏng là những nhu cầu khác nhau. Mô tả vị trí cần làm và yêu cầu về kích thước lắp ghép, độ thuận tiện khi sử dụng hoặc bề mặt hoàn thiện. Kích thước tự ghi nhận chỉ nên xem là tham khảo; khả năng thực hiện còn cần kiểm tra trực tiếp.',
      },
      {
        heading: 'Để việc kiểm tra kỹ thuật cho người có chuyên môn',
        body: 'Không tự tháo chi tiết chịu lực, thử hàn hoặc tiếp cận vị trí cao để bổ sung thông tin. Công việc hàn có rủi ro nhiệt, ánh sáng hồ quang và khói; nội dung này chỉ giúp chuẩn bị câu hỏi, không hướng dẫn thao tác hàn hay xác nhận khả năng chịu lực của một mối nối.',
      },
    ],
  },
  {
    slug: 'trao-doi-lua-chon-mai-che',
    title: 'Chọn mái tôn, mái che: hãy bắt đầu từ cách sử dụng',
    image: '/images/service-roof.jpg',
    imageAlt: 'Mái tôn minh họa cho nội dung trao đổi về mái che',
    excerpt:
      'Một chỗ để xe, lối đi và khu vực sinh hoạt cần được xem xét trong những điều kiện khác nhau.',
    serviceSlug: 'mai-ton',
    details: [
      {
        heading: 'Làm rõ khu vực cần che',
        body: 'Nêu công năng chính của khoảng sân, lối đi hoặc chỗ để xe và điều bạn muốn cải thiện khi trời nắng, trời mưa. Những thông tin như khoảng trống sử dụng, lối ra vào và phần công trình hiện hữu giúp cuộc trao đổi cụ thể hơn. Không cần quyết định ngay loại tấm lợp chỉ từ một hình tham khảo.',
      },
      {
        heading: 'Cân nhắc cả không gian xung quanh',
        body: 'Hãy trao đổi thêm về ánh sáng, độ thông thoáng, hướng thoát nước và yêu cầu giữ lối đi thuận tiện. Vị trí liên kết với công trình đang có cần được kiểm tra; ảnh minh họa không thể thay thế đánh giá hiện trạng hoặc kết luận về kết cấu. Thông số vật liệu phải đối chiếu với hướng dẫn của nhà sản xuất và điều kiện thực tế.',
      },
      {
        heading: 'Thống nhất phạm vi trước khi thống nhất chi phí',
        body: 'Ghi lại phần muốn làm mới, phần muốn giữ và những yêu cầu ưu tiên. Từ đó mới làm rõ hạng mục khảo sát, vật liệu, hoàn thiện và bàn giao. Bài viết không xác định sẵn chiều dày tôn, phương án chịu lực, giá hay thời gian phù hợp cho mọi công trình.',
      },
    ],
  },
  {
    slug: 'ghi-nhan-dau-hieu-mai-dot',
    title: 'Mái bị dột: ghi nhận dấu hiệu từ vị trí an toàn',
    image: '/images/service-roof.jpg',
    imageAlt: 'Mái tôn dùng minh họa, không phải hiện trạng một yêu cầu sửa chữa thực tế',
    excerpt:
      'Thời điểm xuất hiện nước và vị trí quan sát được có ích cho việc tiếp nhận, nhưng chưa đủ để kết luận nguyên nhân.',
    serviceSlug: 'mai-ton',
    details: [
      {
        heading: 'Ghi nhận điều quan sát được',
        body: 'Bạn có thể mô tả khu vực xuất hiện nước trong nhà, khi nào thường xảy ra và hiện tượng là nhỏ giọt hay vệt ẩm. Phân biệt điều mình nhìn thấy với nguyên nhân mình đang nghi ngờ. Điểm nước xuất hiện bên dưới không tự chứng minh vị trí hư hỏng trên mái, nên cần kiểm tra trước khi lựa chọn cách sửa.',
      },
      {
        heading: 'Không lên mái để tự tìm chỗ hỏng',
        body: 'Chỉ ghi nhận từ nơi khô ráo, an toàn; không trèo mái, dùng thang trong mưa hoặc bước lên tấm lợp để chụp ảnh. Tránh tiếp cận nơi có nước gần thiết bị điện và tìm hỗ trợ trực tiếp nếu tình huống không an toàn. Các quan sát phục vụ tư vấn không thay thế biện pháp bảo đảm an toàn tại công trình.',
      },
      {
        heading: 'Gửi mô tả để làm rõ bước tiếp theo',
        body: 'Nêu khu vực công trình, dấu hiệu đã thấy và thời gian thuận tiện trao đổi. Nếu chưa biết tuổi mái hoặc vật liệu, để thông tin đó ở trạng thái chưa rõ. Việc xác định nguyên nhân, phạm vi khảo sát và phương án sửa cần trao đổi riêng, không thể cam kết qua một câu mô tả mái bị dột.',
      },
    ],
  },
  {
    slug: 'cong-hang-rao-hop-khong-gian',
    title: 'Cửa cổng và hàng rào: cân đối công năng với kiểu dáng',
    image: '/images/service-gate.jpg',
    imageAlt: 'Cửa cổng kim loại minh họa cho việc trao đổi công năng và kiểu dáng',
    excerpt:
      'Khoảng mở, lối ra vào và mức độ riêng tư là những thông tin nên làm rõ trước khi chọn mẫu.',
    serviceSlug: 'cua-cong-hang-rao',
    details: [
      {
        heading: 'Kể về cách bạn sử dụng hằng ngày',
        body: 'Cổng cho người đi bộ, xe máy hay ô tô cần được trao đổi theo cách ra vào thực tế. Với hàng rào, hãy nói rõ mong muốn về độ thoáng, riêng tư và sự hài hòa với ngôi nhà. Mẫu hình có thể giúp diễn đạt sở thích, nhưng không xác nhận rằng mọi chi tiết đều phù hợp với vị trí lắp đặt.',
      },
      {
        heading: 'Phân biệt làm mới với sửa một bộ phận',
        body: 'Nếu muốn sửa cửa hoặc cổng đang có, nêu dấu hiệu như khó đóng mở hoặc một bộ phận bị hỏng thay vì tự xác định nguyên nhân. Không tự tháo bản lề hoặc bộ phận đang giữ cánh cổng. Phần liên kết, khoảng mở và vật liệu cần kiểm tra trước khi thống nhất phạm vi gia công hay sửa chữa.',
      },
      {
        heading: 'Trao đổi yêu cầu hoàn thiện',
        body: 'Có thể ghi rõ màu sắc mong muốn, phần công trình muốn giữ và các giới hạn về không gian. Độ bền, khả năng chống gỉ hoặc điều kiện bảo dưỡng phụ thuộc vật liệu, lớp hoàn thiện và môi trường sử dụng; không thể suy ra chỉ từ một hình ảnh minh họa.',
      },
    ],
  },
  {
    slug: 'chuan-bi-lam-tran-la-phong',
    title: 'Trước khi làm trần la phông, cần trao đổi những gì?',
    image: '/images/service-ceiling.jpg',
    imageAlt: 'Trần nhà màu sáng minh họa cho nội dung chuẩn bị làm trần la phông',
    excerpt:
      'Công năng căn phòng và tình trạng phía trên trần quan trọng không kém mẫu bề mặt bạn yêu thích.',
    serviceSlug: 'tran-la-phong',
    details: [
      {
        heading: 'Mô tả căn phòng và mong muốn sử dụng',
        body: 'Cho biết khu vực là phòng khách, phòng ngủ hay không gian kinh doanh; ưu tiên hình thức phẳng, cảm giác thoáng hoặc sự phù hợp với phần nội thất hiện có. Nếu biết chiều cao và kích thước, bạn có thể cung cấp làm tham khảo. Không cần tự mở trần để đo hoặc xem hệ thống phía trên.',
      },
      {
        heading: 'Nói rõ hiện trạng cần kiểm tra',
        body: 'Vết ẩm, dấu hiệu nước thấm và các thiết bị đã có là thông tin nên nêu ngay từ đầu. Không nên mặc định một lớp trần mới sẽ xử lý được nguyên nhân thấm hoặc che được mọi vấn đề bên trên. Vật liệu, hệ treo và cách phối hợp với đèn, điện cần được xem xét theo hiện trạng và tài liệu kỹ thuật phù hợp.',
      },
      {
        heading: 'Tách yêu cầu thẩm mỹ khỏi kết luận kỹ thuật',
        body: 'Hình tham khảo giúp diễn đạt kiểu dáng, màu và cách bố trí bạn thích. Khả năng áp dụng, phạm vi công việc và điều kiện tiếp cận phải được kiểm tra riêng. Bài viết không xác nhận khả năng chịu nước, chịu lửa hay độ bền cho một loại trần chưa được xác định.',
      },
    ],
  },
  {
    slug: 'gui-yeu-cau-tu-van-ro-rang',
    title: 'Một yêu cầu tư vấn rõ ràng nên có những gì?',
    image: '/images/workshop.jpg',
    imageAlt: 'Không gian gia công kim loại minh họa, không phải ảnh cơ sở thực tế',
    excerpt:
      'Mô tả điều cần làm, điều đang gặp và thông tin nào chưa biết để bắt đầu cuộc trao đổi có ích.',
    details: [
      {
        heading: 'Viết theo nhu cầu thực tế',
        body: 'Bắt đầu bằng hạng mục cần làm hoặc sửa, hiện trạng và kết quả mong muốn. Ví dụ: muốn xem xét mái che cho chỗ để xe, cần giữ lối ra vào thoáng và chưa biết vật liệu phù hợp. Mô tả ngắn nhưng cụ thể hữu ích hơn việc chọn một phương án kỹ thuật khi chưa có kiểm tra.',
      },
      {
        heading: 'Điền những thông tin đã có',
        body: 'Biểu mẫu yêu cầu họ tên, số điện thoại, dịch vụ và mô tả công việc; khu vực và thời gian mong muốn có thể bổ sung nếu đã biết. Không cần đoán giá trị còn thiếu hoặc ghi thông tin nhạy cảm không phục vụ tư vấn. Nếu dùng nội dung mẫu do chatbot chuẩn bị, hãy kiểm tra và sửa trước khi chủ động gửi.',
      },
      {
        heading: 'Xem việc gửi là bước bắt đầu trao đổi',
        body: 'Gửi yêu cầu không đồng nghĩa đã chốt lịch, phương án, chi phí hoặc bảo hành. Những nội dung này chỉ được thống nhất khi có đủ thông tin. Nếu biểu mẫu chưa gửi thành công, hãy đọc thông báo và kiểm tra lại; không coi nội dung còn trên màn hình là một yêu cầu đã được tiếp nhận.',
      },
    ],
  },
];

export function guideAnchor(slug: string) {
  return `guide-${slug}`;
}

/** Callers pass the public catalog; working drafts and projects never create service links. */
export function relatedPublishedService(guide: WorkshopGuide, services: readonly PublicContent[]) {
  if (!guide.serviceSlug) return undefined;
  return services.find(
    (service) => service.kind === 'service' && service.slug === guide.serviceSlug,
  );
}
