import type { Metadata } from 'next';
import { getPublicServices } from '@/lib/content';
import { PageIntro } from '@/components/page-intro';
import { ContactForm } from '@/components/contact-form';
export const metadata: Metadata = {
  title: 'Liên hệ & yêu cầu tư vấn',
  description: 'Chia sẻ nhu cầu gia công hoặc thi công và gửi yêu cầu tư vấn.',
};
export default async function Contact() {
  const services = await getPublicServices();
  return (
    <>
      <PageIntro
        eyebrow="KẾT NỐI VỚI CHÚNG TÔI"
        title="Bắt đầu từ nhu cầu của bạn."
        description="Mô tả điều bạn đang cần. Những thông tin ban đầu giúp cuộc trao đổi tiếp theo rõ ràng và phù hợp hơn."
      />
      <section className="page-content">
        <div className="container contact-grid">
          <aside className="contact-copy">
            <span className="eyebrow">YÊU CẦU TƯ VẤN</span>
            <h2>
              Chia sẻ một chút.
              <br />
              Hiểu nhau nhiều hơn.
            </h2>
            <p>
              Bạn chưa cần có đủ kích thước hay bản vẽ. Hãy mô tả hạng mục và bổ sung những thông
              tin hiện có.
            </p>
            <div className="step">
              <strong>01 — Mô tả nhu cầu</strong>
              <span>Chọn dịch vụ và chia sẻ hiện trạng hoặc mong muốn.</span>
            </div>
            <div className="step">
              <strong>02 — Kiểm tra thông tin</strong>
              <span>Bạn được sửa thông tin chatbot đã chuẩn bị trước khi gửi.</span>
            </div>
            <div className="step">
              <strong>03 — Chủ động gửi yêu cầu</strong>
              <span>Yêu cầu chỉ được tiếp nhận sau khi bạn bấm gửi và dữ liệu hợp lệ.</span>
            </div>
            <p className="note">Biểu mẫu hoạt động độc lập với trợ lý tư vấn.</p>
          </aside>
          <ContactForm services={services} />
        </div>
      </section>
    </>
  );
}
