import type { ContentDraft, ContentRecord, PublicContent } from './types';

const date = '2026-11-09T00:00:00.000Z';
const serviceDrafts: ContentDraft[] = [
  {
    title: 'Hàn nhôm',
    slug: 'han-nhom',
    category: 'Gia công',
    summary:
      'Trao đổi nhu cầu gia công, liên kết và sửa chữa hạng mục nhôm theo đặc điểm vật liệu và không gian sử dụng.',
    description:
      'Một khung nhôm cần sửa, một chi tiết cần liên kết hay một hạng mục đặt theo kích thước đều cần được xem xét từ vật liệu thực tế. Cơ khí Bùi Xuân Đức tiếp nhận mô tả để làm rõ mục đích sử dụng, hiện trạng và yêu cầu hoàn thiện trước khi trao đổi phương án.\n\nVới nhôm, không nên chọn cách xử lý chỉ từ hình dáng bên ngoài. Loại nhôm, chiều dày, lớp phủ và vị trí liên kết là những thông tin cần kiểm tra. Bạn có thể bắt đầu bằng mô tả ngắn về chi tiết đang sử dụng, vị trí cần xử lý và điều mình muốn cải thiện; kích thước cung cấp ban đầu chỉ là thông tin tham khảo.',
    image: '/images/service-aluminium.jpg',
    scope: [
      'Tiếp nhận nhu cầu gia công chi tiết và khung nhôm',
      'Xem xét vị trí liên kết, mối nối hoặc bộ phận bị hư hỏng',
      'Trao đổi kích thước, kiểu dáng và mục đích sử dụng',
      'Làm rõ yêu cầu bề mặt và sự phù hợp với phần đang có',
      'Xác định phạm vi xử lý sau khi kiểm tra vật liệu thực tế',
    ],
    sections: [
      {
        heading: 'Những nhu cầu có thể trao đổi',
        body: 'Bạn có thể gửi yêu cầu về khung nhôm, chi tiết liên kết, bộ phận cần gia công theo kích thước hoặc vị trí cần kiểm tra để sửa chữa. Hãy nêu rõ hạng mục dùng trong nhà hay ngoài trời, đang lắp cố định hay có thể tháo rời. Việc tiếp nhận nhu cầu không thay thế cho đánh giá khả năng thực hiện trên vật liệu cụ thể.',
      },
      {
        heading: 'Đồng bộ với hạng mục hiện có',
        body: 'Một chi tiết mới cần phù hợp với kích thước lắp ghép, khoảng hở và cách sử dụng của phần cũ. Nếu ưu tiên giữ kiểu dáng hoặc màu bề mặt, hãy cho biết ngay từ đầu để người tư vấn xem xét giới hạn hoàn thiện. Không phải mọi bề mặt nhôm đều có thể xử lý giống nhau hoặc phục hồi về hình thức ban đầu.',
      },
      {
        heading: 'Thông tin giúp tư vấn sát nhu cầu',
        body: 'Mô tả vị trí cần làm, dấu hiệu hư hỏng nếu có và kết quả mong muốn. Nếu biết tên vật liệu hoặc có thông tin từ nhà sản xuất, bạn có thể cung cấp qua kênh liên hệ trực tiếp. Không cần tự tháo một bộ phận đang chịu lực hoặc nằm trên cao chỉ để lấy kích thước.',
      },
      {
        heading: 'Quy trình thống nhất công việc',
        body: 'Từ yêu cầu của bạn, cơ sở trao đổi thêm về vật liệu, kích thước và điều kiện tiếp cận. Khi cần, việc kiểm tra thực tế được bàn riêng trước khi xác định phạm vi gia công, hoàn thiện và cách bàn giao. Chi phí, thời gian và điều kiện thực hiện chỉ được trao đổi khi đã có đủ thông tin.',
      },
      {
        heading: 'Lưu ý về vật liệu và liên kết',
        body: 'Phương pháp liên kết cần phù hợp với loại nhôm và chức năng của chi tiết. Hạng mục chịu lực, liên quan an toàn hoặc có yêu cầu riêng từ nhà sản xuất cần được kiểm tra theo tài liệu và điều kiện thực tế. Website không xác nhận khả năng chịu tải hoặc chỉ định thông số hàn từ một mô tả ngắn.',
      },
    ],
    faqs: [
      {
        question: 'Nhôm bị nứt có thể hàn lại được không?',
        answer:
          'Cần kiểm tra loại nhôm, vị trí nứt và chức năng của bộ phận trước khi kết luận. Hãy mô tả chi tiết đang dùng ở đâu và dấu hiệu quan sát được để làm rõ việc sửa chữa có phù hợp hay cần phương án khác.',
      },
      {
        question: 'Chưa biết loại nhôm thì có gửi yêu cầu được không?',
        answer:
          'Có. Hãy nêu tên hạng mục, mục đích sử dụng và hiện trạng. Loại vật liệu chưa xác định được ghi nhận là thông tin cần kiểm tra, không tự suy đoán từ màu sắc hoặc hình dáng.',
      },
      {
        question: 'Có thể gia công theo mẫu hoặc kích thước tôi cung cấp không?',
        answer:
          'Bạn có thể gửi mô tả mẫu và kích thước dự kiến để bắt đầu trao đổi. Kích thước lắp ghép, vật liệu và khả năng thực hiện cần được kiểm tra trước khi thống nhất công việc.',
      },
      {
        question: 'Sau khi xử lý, bề mặt có giống hoàn toàn phần cũ không?',
        answer:
          'Không thể cam kết chỉ qua mô tả. Lớp phủ, tình trạng sử dụng và vị trí xử lý có thể ảnh hưởng hình thức; yêu cầu hoàn thiện cần được trao đổi cụ thể trước khi thực hiện.',
      },
      {
        question: 'Tôi cần cung cấp gì để hỏi chi phí?',
        answer:
          'Hãy chuẩn bị mô tả hạng mục, kích thước nếu biết, vị trí cần xử lý và khu vực công trình. Website không báo giá tự động; cơ sở cần xem xét vật liệu và phạm vi thực tế trước khi trao đổi chi phí.',
      },
    ],
  },
  {
    title: 'Hàn sắt',
    slug: 'han-sat',
    category: 'Gia công',
    summary:
      'Gia công và trao đổi nhu cầu sửa chữa hạng mục sắt, chú trọng kích thước lắp ghép, công năng và điều kiện sử dụng.',
    description:
      'Các hạng mục sắt trong nhà ở và không gian kinh doanh cần cân đối giữa công năng, hình thức và điều kiện lắp đặt. Cơ khí Bùi Xuân Đức tiếp nhận nhu cầu gia công mới, chỉnh sửa hoặc xem xét sửa chữa để làm rõ từng phần việc trước khi thực hiện.\n\nBạn có thể mô tả một khung đang cần hoàn thiện, bộ phận bị hư hỏng hoặc hạng mục muốn làm theo kích thước riêng. Việc lựa chọn vật liệu, cách liên kết và xử lý bề mặt cần dựa trên hiện trạng; không mặc định một mẫu có thể áp dụng giống nhau cho mọi công trình.',
    image: '/images/service-steel.jpg',
    scope: [
      'Gia công khung và chi tiết sắt theo nhu cầu đã làm rõ',
      'Tiếp nhận yêu cầu chỉnh sửa kích thước hoặc vị trí lắp ghép',
      'Xem xét bộ phận hư hỏng, mối nối và bề mặt xuống cấp',
      'Trao đổi kiểu dáng, cách sử dụng và yêu cầu hoàn thiện',
      'Làm rõ điều kiện lắp đặt trước khi thống nhất phạm vi',
    ],
    sections: [
      {
        heading: 'Từ chi tiết nhỏ đến hạng mục đồng bộ',
        body: 'Nhu cầu có thể bắt đầu từ một chi tiết cần thay thế, khung cần gia công hoặc phần việc bổ sung vào hạng mục đang có. Khi gửi yêu cầu, hãy phân biệt phần giữ lại và phần muốn làm mới. Điều này giúp cuộc trao đổi tập trung vào công năng cần đạt, thay vì chỉ chọn một hình dáng tham khảo.',
      },
      {
        heading: 'Khi cần kiểm tra hiện trạng trước',
        body: 'Với bộ phận bị cong, mối liên kết có dấu hiệu bất thường hoặc bề mặt xuống cấp, cần xem xét cả vùng xung quanh trước khi quyết định sửa. Không thể xác nhận độ an toàn chỉ từ một dấu hiệu nhìn thấy. Hạng mục chịu lực cần được đánh giá theo chức năng và điều kiện công trình.',
      },
      {
        heading: 'Hoàn thiện theo vị trí sử dụng',
        body: 'Hạng mục trong nhà, ngoài trời hoặc thường tiếp xúc với nước có các yêu cầu sử dụng khác nhau. Hãy nói rõ mong muốn về bề mặt, màu sắc và cách vệ sinh để xem xét vật liệu hoàn thiện phù hợp. Hiệu quả thực tế còn phụ thuộc nền vật liệu, quy trình và cách sử dụng sau này; không có cam kết chung cho mọi trường hợp.',
      },
      {
        heading: 'Các bước trao đổi trước khi gia công',
        body: 'Cơ sở ghi nhận công năng, kích thước dự kiến và khu vực lắp đặt, sau đó làm rõ kiểu dáng cùng các điểm liên kết. Nếu thông tin chưa đủ, việc kiểm tra thực tế cần được thống nhất trước. Phạm vi, chi phí và thời gian được trao đổi riêng trên nội dung hai bên đã làm rõ.',
      },
      {
        heading: 'Lưu ý với hạng mục đang sử dụng',
        body: 'Hãy thông báo nếu khu vực còn đồ đạc, đường điện, vật liệu dễ cháy hoặc lối đi cần duy trì. Công việc có nhiệt, tia lửa hoặc thao tác cắt cần được người thực hiện đánh giá điều kiện an toàn. Khách hàng không cần tự cắt, tháo hay thử tải bộ phận để mô tả nhu cầu.',
      },
    ],
    faqs: [
      {
        question: 'Chỉ cần sửa một chi tiết nhỏ thì gửi yêu cầu thế nào?',
        answer:
          'Hãy nêu tên hạng mục, phần cần sửa, hiện trạng và khu vực công trình. Cơ sở sẽ làm rõ phạm vi và điều kiện tiếp cận trước khi xác nhận khả năng thực hiện.',
      },
      {
        question: 'Sắt bị gỉ có cần thay toàn bộ không?',
        answer:
          'Không thể kết luận chỉ từ màu bề mặt. Mức độ xuống cấp, vị trí và chức năng của bộ phận cần được kiểm tra để xem xét xử lý bề mặt, sửa một phần hay thay thế.',
      },
      {
        question: 'Có thể làm theo kích thước hoặc kiểu dáng tôi chọn không?',
        answer:
          'Bạn có thể cung cấp kích thước dự kiến và mô tả kiểu dáng. Người tư vấn cần kiểm tra cách lắp ghép, công năng và điều kiện sử dụng trước khi thống nhất mẫu thực hiện.',
      },
      {
        question: 'Tôi có phải tự tháo hạng mục cũ trước khi tư vấn không?',
        answer:
          'Không nên tự tháo phần đang cố định, chịu lực hoặc có nguy cơ mất an toàn. Hãy mô tả hiện trạng và trao đổi việc kiểm tra, tháo dỡ nếu cần với người tư vấn.',
      },
      {
        question: 'Website có xác nhận thời gian hoàn thành ngay không?',
        answer:
          'Không. Thời gian phụ thuộc phạm vi, vật liệu, điều kiện thực hiện và lịch được trao đổi trực tiếp. Trường thời gian mong muốn trong biểu mẫu chỉ ghi nhận nhu cầu của bạn.',
      },
    ],
  },
  {
    title: 'Mái tôn & sửa mái dột',
    slug: 'mai-ton',
    category: 'Thi công',
    summary:
      'Tiếp nhận nhu cầu làm mái tôn, cải tạo mái che và kiểm tra tình trạng mái bị dột trước khi lựa chọn phương án.',
    description:
      'Một mái che mới cần phù hợp với không gian sử dụng; một mái đang dột cần được tìm hiểu hiện trạng trước khi sửa. Cơ khí Bùi Xuân Đức tiếp nhận cả nhu cầu mái tôn mới và sửa chữa mái tôn bị dột, bắt đầu từ vị trí công trình, dấu hiệu quan sát được và thời gian mong muốn.\n\nVết nước trên trần hoặc trong nhà chưa đủ để xác định chính xác nơi phát sinh vấn đề. Không nên mặc định chỉ cần vá một điểm hay thay toàn bộ mái. Phạm vi kiểm tra, phương án xử lý và điều kiện thực hiện cần được trao đổi trực tiếp sau khi có thông tin phù hợp.',
    image: '/images/service-roof.jpg',
    scope: [
      'Làm rõ nhu cầu mái tôn mới và mái che dân dụng',
      'Tiếp nhận yêu cầu sửa mái tôn bị dột',
      'Ghi nhận vị trí nước xuất hiện và hoàn cảnh phát sinh',
      'Trao đổi nhu cầu cải tạo, thay thế một phần hoặc toàn bộ mái',
      'Xem xét các phần liên quan đến thoát nước và tiếp giáp',
      'Thống nhất việc kiểm tra hiện trạng trước khi chọn cách xử lý',
    ],
    sections: [
      {
        heading: 'Mái che cho sinh hoạt hằng ngày',
        body: 'Sân trước, lối đi hoặc khu sinh hoạt phụ có thể cần một phương án che phù hợp với cách sử dụng. Hãy cho biết khu vực cần che, mong muốn về ánh sáng, sự thông thoáng và phần hiện có muốn giữ lại. Kích thước, nền liên kết và các điều kiện công trình phải được kiểm tra trước khi chốt thiết kế.',
      },
      {
        heading: 'Nếu mái đang bị dột',
        body: 'Hãy mô tả nước xuất hiện ở đâu, xảy ra khi mưa như thế nào và khu vực bị ảnh hưởng. Nếu trước đây đã sửa, thông tin đó cũng giúp việc trao đổi rõ hơn. Đây là dữ liệu ban đầu để xem xét khảo sát, không phải căn cứ tự động xác định nguyên nhân hay cam kết một cách sửa cụ thể.',
      },
      {
        heading: 'Những điểm cần làm rõ khi cải tạo',
        body: 'Cần phân biệt phần mái muốn giữ, phần muốn thay và các hạng mục liên quan như trần phía dưới, tường tiếp giáp hoặc đường thoát nước. Mục tiêu là tránh bỏ sót phần việc ảnh hưởng đến sử dụng sau này. Vật liệu và cách lắp đặt cần đối chiếu hướng dẫn của nhà sản xuất cùng điều kiện công trình, không chọn chỉ theo ảnh tham khảo.',
      },
      {
        heading: 'Tiếp nhận, kiểm tra và thống nhất phạm vi',
        body: 'Bạn gửi nhu cầu và khu vực công trình; cơ sở hỏi thêm hiện trạng, phần việc mong muốn và điều kiện tiếp cận. Khi cần, hai bên trao đổi việc khảo sát trước khi lựa chọn phương án. Chi phí, thời gian và các điều kiện liên quan được thống nhất riêng sau khi làm rõ phạm vi, không được chatbot tự cam kết.',
      },
      {
        heading: 'An toàn khi mái có dấu hiệu bất thường',
        body: 'Không tự leo lên mái, đi trên tấm tôn hoặc tiếp cận vị trí cao để kiểm tra, đặc biệt khi bề mặt ướt hay thời tiết xấu. Bạn chỉ cần ghi nhận thông tin từ vị trí an toàn. Nếu nước ảnh hưởng đến khu vực có điện hoặc có dấu hiệu nguy hiểm, hãy ưu tiên giữ khoảng cách và tìm hỗ trợ trực tiếp phù hợp.',
      },
    ],
    faqs: [
      {
        question: 'Nhà bị dột mái tôn thì nên cung cấp những thông tin gì?',
        answer:
          'Hãy nêu khu vực công trình, nơi thấy nước, tình huống xuất hiện và thời gian mong muốn được trao đổi. Nếu biết lịch sử sửa mái, bạn có thể bổ sung; không cần tự leo lên mái để tìm điểm dột.',
      },
      {
        question: 'Thấy nước nhỏ ở một chỗ có xác định ngay chỗ mái hỏng không?',
        answer:
          'Chưa đủ căn cứ để kết luận. Vị trí nước xuất hiện bên trong có thể chưa phản ánh đầy đủ hiện trạng phía trên; cần kiểm tra phù hợp trước khi xác định nguyên nhân và phương án.',
      },
      {
        question: 'Mái bị dột có bắt buộc thay mới toàn bộ không?',
        answer:
          'Chưa thể xác nhận khi chưa kiểm tra. Việc sửa một phần, cải tạo hay thay mới cần dựa trên tình trạng mái, phần liên quan và mục tiêu sử dụng của bạn.',
      },
      {
        question: 'Có thể báo giá sửa mái chỉ từ diện tích tôi ước lượng không?',
        answer:
          'Diện tích dự kiến là thông tin ban đầu, chưa đủ để chốt chi phí. Cần làm rõ hiện trạng, vật liệu, điều kiện tiếp cận và phạm vi xử lý; website không có báo giá tự động.',
      },
      {
        question: 'Tôi muốn xử lý vào một ngày cụ thể thì có được xác nhận ngay không?',
        answer:
          'Bạn có thể ghi ngày mong muốn trong biểu mẫu. Đây là yêu cầu để trao đổi, chưa phải lịch thi công được xác nhận; cơ sở cần xem xét phạm vi và điều kiện thực hiện.',
      },
    ],
  },
  {
    title: 'Trần la phông',
    slug: 'tran-la-phong',
    category: 'Hoàn thiện',
    summary:
      'Trao đổi phương án hoàn thiện hoặc cải tạo trần, cân đối hình thức, công năng và điều kiện hiện trạng của không gian.',
    description:
      'Trần la phông góp phần tạo cảm giác gọn gàng và thống nhất cho phòng ở, khu sinh hoạt hoặc không gian kinh doanh. Khi làm mới hay cải tạo, cần xem xét chiều cao hiện có, bố trí ánh sáng, nhu cầu sử dụng và những phần kỹ thuật nằm phía trên.\n\nCơ khí Bùi Xuân Đức tiếp nhận mô tả để làm rõ kiểu trần mong muốn, hiện trạng mái hoặc trần cũ và phạm vi hoàn thiện. Việc chọn vật liệu không chỉ dựa vào mẫu nhìn đẹp; điều kiện ẩm, khả năng tiếp cận để bảo trì và hướng dẫn lắp đặt của vật liệu cũng cần được xem xét.',
    image: '/images/service-ceiling.jpg',
    scope: [
      'Tiếp nhận nhu cầu làm mới hoặc cải tạo trần la phông',
      'Trao đổi bố cục trần, kiểu dáng và mong muốn về ánh sáng',
      'Ghi nhận hiện trạng trần cũ, mái và dấu hiệu ẩm nếu có',
      'Làm rõ vị trí đèn và những thiết bị liên quan',
      'Thống nhất vật liệu, phạm vi và yêu cầu hoàn thiện',
    ],
    sections: [
      {
        heading: 'Bố cục phù hợp với căn phòng',
        body: 'Trước khi chọn một mẫu trần, hãy xác định cách căn phòng được sử dụng và cảm giác không gian bạn mong muốn. Bố cục đơn giản, các đường nét liền mạch hoặc sự phối hợp với đèn đều cần cân nhắc theo kích thước thực tế. Ảnh tham khảo giúp trao đổi ý tưởng, không thay cho việc kiểm tra hiện trạng.',
      },
      {
        heading: 'Làm mới và cải tạo trần cũ',
        body: 'Với không gian mới, cần phối hợp trần với các phần kỹ thuật đã dự kiến. Với trần cũ, hãy mô tả phần muốn giữ, dấu hiệu xuống cấp và thay đổi mong muốn. Những vấn đề phía trên trần như thấm nước cần được làm rõ trước khi chỉ xử lý bề mặt bên dưới.',
      },
      {
        heading: 'Vật liệu và nhu cầu bảo trì',
        body: 'Tên gọi la phông có thể được dùng cho nhiều lựa chọn vật liệu và cách hoàn thiện. Cần trao đổi rõ loại dự kiến, môi trường sử dụng và vị trí cần tiếp cận về sau. Khả năng chống ẩm, cách nhiệt, cách âm hay chống cháy không được mặc định; các đặc tính này phải dựa trên tài liệu sản phẩm và cấu tạo thực tế.',
      },
      {
        heading: 'Quy trình trao đổi hạng mục trần',
        body: 'Bạn cung cấp khu vực công trình, mô tả phòng và nhu cầu làm mới hoặc sửa đổi. Người tư vấn làm rõ hiện trạng, kiểu dáng, vật liệu và phần cần phối hợp với đèn hoặc thiết bị. Khi đã đủ thông tin, hai bên mới thống nhất phạm vi, điều kiện thực hiện và các nội dung bàn giao.',
      },
      {
        heading: 'Lưu ý trước khi thay đổi trần',
        body: 'Hãy thông báo vị trí có dấu hiệu ẩm, võng hoặc bộ phận lỏng nếu quan sát được từ bên dưới. Không tự tháo tấm trần hay tác động vào hệ đỡ, đường điện để kiểm tra. Việc treo thiết bị hoặc thay đổi cấu tạo cần được xem xét theo hướng dẫn phù hợp, không suy ra khả năng chịu tải từ hình thức trần.',
      },
    ],
    faqs: [
      {
        question: 'Chưa chọn vật liệu la phông thì có được tư vấn không?',
        answer:
          'Có. Bạn có thể bắt đầu bằng mô tả căn phòng, nhu cầu sử dụng và kiểu dáng mong muốn. Vật liệu cụ thể được trao đổi theo hiện trạng và thông tin sản phẩm phù hợp.',
      },
      {
        question: 'Trần có vết ố thì chỉ cần thay phần nhìn thấy được không?',
        answer:
          'Cần làm rõ nguyên nhân và hiện trạng trước khi chọn cách xử lý. Nếu có thấm từ phía trên, chỉ thay bề mặt có thể chưa giải quyết được vấn đề; website không chẩn đoán từ một dấu vết.',
      },
      {
        question: 'La phông có mặc nhiên cách âm hoặc chống nóng không?',
        answer:
          'Không thể mặc định. Hiệu quả phụ thuộc vật liệu, cấu tạo và điều kiện lắp đặt; các đặc tính cụ thể cần được đối chiếu thông tin của nhà sản xuất.',
      },
      {
        question: 'Có cần nói trước vị trí đèn và thiết bị trên trần không?',
        answer:
          'Có. Thông tin này giúp làm rõ bố cục và phần việc cần phối hợp. Mọi thay đổi liên quan đường điện hoặc thiết bị cần được người có chuyên môn phù hợp xem xét.',
      },
      {
        question: 'Tôi có thể gửi mẫu trần để tham khảo không?',
        answer:
          'Bạn có thể mô tả mẫu và những điểm mình thích khi liên hệ trực tiếp. Mẫu cần được điều chỉnh theo kích thước phòng, hiện trạng và vật liệu đã thống nhất, không sao chép nguyên trạng một cách mặc định.',
      },
    ],
  },
  {
    title: 'Cửa, cổng & hàng rào',
    slug: 'cua-cong-hang-rao',
    category: 'Gia công',
    summary:
      'Gia công cửa, cổng và hàng rào theo công năng, kiểu dáng mặt tiền và điều kiện lắp đặt của từng không gian.',
    description:
      'Cửa, cổng và hàng rào định hình lối vào, phân chia không gian và tạo sự thống nhất cho mặt tiền. Một phương án phù hợp cần bắt đầu từ cách sử dụng hằng ngày: người đi lại, phương tiện ra vào, khoảng mở và phần công trình đang có.\n\nCơ khí Bùi Xuân Đức tiếp nhận nhu cầu làm mới, thay thế hoặc chỉnh sửa để cùng làm rõ kích thước, kiểu dáng, vật liệu và bề mặt hoàn thiện. Khách hàng có thể nêu ý tưởng yêu thích, nhưng phương án cuối cần được kiểm tra theo vị trí lắp đặt; website không xác nhận khả năng chống trộm hay mức độ an toàn từ một hình minh họa.',
    image: '/images/service-gate.jpg',
    scope: [
      'Gia công cửa theo vị trí và công năng đã làm rõ',
      'Trao đổi nhu cầu cổng và khoảng mở phục vụ ra vào',
      'Làm rõ kiểu dáng, độ kín và cách bố trí hàng rào',
      'Tiếp nhận yêu cầu thay thế hoặc chỉnh sửa hạng mục cũ',
      'Xem xét điểm lắp ghép, phụ kiện và bề mặt hoàn thiện',
      'Phối hợp hình thức với mặt tiền và phần công trình hiện có',
    ],
    sections: [
      {
        heading: 'Bắt đầu từ cách sử dụng lối vào',
        body: 'Hãy cho biết lối vào phục vụ người đi bộ hay phương tiện, phía trước có khoảng trống thế nào và phần nào cần giữ lại. Cách mở cửa hoặc cổng cần cân nhắc theo điều kiện thực tế. Nhu cầu riêng tư, sự thông thoáng và hình thức mặt tiền cũng nên được trao đổi từ đầu.',
      },
      {
        heading: 'Đường nét thống nhất với mặt tiền',
        body: 'Bạn có thể chọn một hướng hình thức rồi trao đổi cách áp dụng cho các hạng mục liên quan. Cần cân đối tỷ lệ, cách phân chia ô và bề mặt hoàn thiện theo không gian cụ thể. Một mẫu đẹp trong ảnh chưa chắc phù hợp với khoảng mở, trụ hiện có hoặc cách sử dụng tại công trình của bạn.',
      },
      {
        heading: 'Thay thế hoặc điều chỉnh phần đang có',
        body: 'Nếu cửa bị vướng, cổng vận hành bất thường hoặc hàng rào có phần xuống cấp, hãy mô tả dấu hiệu và thời điểm bắt đầu. Cần kiểm tra điểm liên kết, bộ phận liên quan và điều kiện sử dụng trước khi kết luận chỉ sửa một chi tiết hay thay hạng mục. Không tự tháo bản lề hoặc bộ phận đang đỡ cánh.',
      },
      {
        heading: 'Từ ý tưởng đến phạm vi thống nhất',
        body: 'Quy trình bắt đầu bằng mô tả nhu cầu, khu vực và kích thước dự kiến. Sau khi làm rõ hiện trạng, người tư vấn trao đổi kiểu dáng, vật liệu, phụ kiện và phần lắp đặt. Chi phí, thời gian và điều kiện bàn giao được xác nhận riêng trên phạm vi cụ thể, không phát sinh cam kết tự động từ biểu mẫu.',
      },
      {
        heading: 'Những yêu cầu nên nói rõ từ đầu',
        body: 'Hãy nêu nếu gia đình cần giữ lối đi trong thời gian thực hiện, có trẻ nhỏ hoặc có yêu cầu riêng về vận hành. Những nhu cầu liên quan an toàn, phụ kiện khóa hay thiết bị tự động cần xem xét riêng theo sản phẩm và điều kiện thực tế. Không mặc định mọi lựa chọn đều nằm trong cùng một hạng mục.',
      },
    ],
    faqs: [
      {
        question: 'Nên chọn cổng theo mẫu ảnh hay theo kích thước thực tế?',
        answer:
          'Mẫu ảnh giúp diễn đạt sở thích, còn phương án thực hiện cần phù hợp kích thước, khoảng mở và phần công trình hiện có. Bạn có thể gửi ý tưởng để cùng điều chỉnh thay vì chốt chỉ từ hình mẫu.',
      },
      {
        question: 'Cửa bị kẹt có xác định ngay là hỏng bản lề không?',
        answer:
          'Chưa đủ căn cứ. Cần kiểm tra hiện trạng và bộ phận liên quan trước khi kết luận. Hãy mô tả dấu hiệu vận hành; tránh cố dùng lực hoặc tự tháo bộ phận đỡ cánh.',
      },
      {
        question: 'Có thể chỉ thay một đoạn hàng rào không?',
        answer:
          'Bạn có thể gửi nhu cầu thay một phần. Khả năng giữ lại phần còn lại, cách liên kết và sự đồng bộ cần được xem xét trước khi thống nhất phạm vi.',
      },
      {
        question: 'Cần chuẩn bị thông tin gì khi đặt làm cửa hoặc cổng?',
        answer:
          'Hãy nêu khu vực công trình, mục đích sử dụng, kích thước dự kiến nếu biết, kiểu dáng mong muốn và phần hiện có cần giữ. Người tư vấn sẽ hỏi thêm điều kiện lắp đặt và phụ kiện.',
      },
      {
        question: 'Các mẫu minh họa có phải công trình cơ sở đã thi công không?',
        answer:
          'Không. Hình ảnh và video được dùng để tham khảo ý tưởng, không phải bằng chứng về công trình thực tế, thiết bị hoặc lịch sử thi công của cơ sở.',
      },
    ],
  },
];

const projectDrafts: ContentDraft[] = [
  {
    title: 'Không gian mái che dân dụng',
    slug: 'mai-che-dan-dung',
    category: 'Mái tôn',
    summary:
      'Ý tưởng tổ chức mái che cho sân, lối đi và khu sinh hoạt phụ, cân đối ánh sáng với nhu cầu che chắn.',
    description:
      'Một khoảng sân có mái che có thể được hình dung từ cách gia đình đi lại, cất đồ hoặc sử dụng khu sinh hoạt phụ. Khi tham khảo ý tưởng, hãy chú ý khoảng mở, sự thông thoáng và mối liên hệ với cửa ra vào thay vì chỉ nhìn màu mái.\n\nBố cục thực hiện cần xem xét theo công trình, nền liên kết và đường thoát nước. Hình ảnh, video chỉ minh họa không gian và gợi mở câu hỏi để trao đổi; không phải hồ sơ công trình do Cơ khí Bùi Xuân Đức đã thi công và không xác nhận một cấu tạo kỹ thuật cụ thể.',
    image: '/images/project-roof.jpg',
    scope: [
      'Tham khảo cách bố trí mái che cho sân và lối đi',
      'Cân nhắc nhu cầu ánh sáng và sự thông thoáng',
      'Làm rõ phần mái, tường hoặc công trình muốn giữ lại',
      'Trao đổi riêng điều kiện thoát nước và liên kết thực tế',
    ],
  },
  {
    title: 'Hạng mục cửa & khung sắt',
    slug: 'cua-khung-sat',
    category: 'Cửa & cổng',
    summary:
      'Tham khảo đường nét cửa, cổng và khung sắt để định hình lối vào thống nhất với mặt tiền.',
    description:
      'Lối vào có thể được nhấn bằng nhịp chia ô, đường nét khung và sự đồng bộ giữa cửa với hàng rào. Những hình ảnh minh họa giúp bạn chọn điểm mình yêu thích: cảm giác thoáng, mức độ kín hoặc một bố cục giản dị dễ kết hợp với phần mặt tiền đang có.\n\nTrước khi phát triển ý tưởng, cần làm rõ khoảng mở, cách ra vào và vị trí lắp ghép. Đây là tư liệu tham khảo hình thức, không phải công trình thực tế đã nghiệm thu của cơ sở, không xác nhận vật liệu, khả năng chịu lực hoặc mức độ bảo vệ của mẫu.',
    image: '/images/project-gate.jpg',
    scope: [
      'Tham khảo tỷ lệ và nhịp chia ô cửa, cổng',
      'Phối hợp hình thức với mặt tiền hiện có',
      'Cân nhắc khoảng mở và nhu cầu đi lại',
      'Trao đổi vật liệu, phụ kiện theo công trình cụ thể',
    ],
  },
  {
    title: 'Chi tiết gia công kim loại',
    slug: 'gia-cong-kim-loai',
    category: 'Gia công',
    summary:
      'Góc nhìn minh họa về mối liên kết, chi tiết lắp ghép và bề mặt trong công việc gia công kim loại.',
    description:
      'Một hạng mục cơ khí được hình thành từ nhiều chi tiết cần khớp với công năng chung. Khi tham khảo hình ảnh gia công, bạn có thể tập trung vào cách tổ chức đường nét, vị trí nối và sự liền mạch của bề mặt để diễn đạt rõ hơn nhu cầu của mình.\n\nHình ảnh cận cảnh không đủ để đánh giá chất lượng kỹ thuật của một mối nối hay khả năng làm việc của toàn hạng mục. Tư liệu ở đây chỉ minh họa nghề cơ khí, không thể hiện nhân sự, máy móc, quy trình hoặc lịch sử thi công thực tế của Cơ khí Bùi Xuân Đức.',
    image: '/images/project-metal.jpg',
    scope: [
      'Gợi mở cách diễn đạt nhu cầu gia công chi tiết',
      'Tham khảo đường nét và bề mặt hoàn thiện',
      'Phân biệt ý tưởng hình thức với yêu cầu kỹ thuật',
      'Làm rõ kích thước lắp ghép trước khi thực hiện',
    ],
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
