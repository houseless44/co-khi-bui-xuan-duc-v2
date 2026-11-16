import type { Metadata } from 'next';
import { getPublicServices } from '@/lib/content';
import { PageIntro } from '@/components/page-intro';
import { ContactForm } from '@/components/contact-form';
import { FaqList } from '@/components/faq-list';
import { businessProfile, generalFaqs } from '@/lib/business-profile';
import { LocationLookup } from '@/components/location-lookup';
import { workshopScenes } from '@/lib/workshop-scenes';
import { ContextScene } from '@/components/workshop-context';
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
        media={workshopScenes.consultation}
        action={{ href: '#consultation-form', label: 'Đến biểu mẫu tư vấn' }}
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
            <div className="contact-details">
              <h3>Thông tin liên hệ</h3>
              <address>{businessProfile.address}</address>
              <a href={businessProfile.phoneHref}>Điện thoại: {businessProfile.phone}</a>
              <a href={businessProfile.facebook} target="_blank" rel="noopener noreferrer">
                Trao đổi qua Facebook · Mở tab mới ↗
              </a>
            </div>
            <ContextScene scene="workshop" compact />
          </aside>
          <div id="consultation-form" tabIndex={-1}>
            <ContactForm services={services} />
          </div>
        </div>
      </section>
      <div className="section section-tint">
        <div className="container">
          <LocationLookup />
        </div>
      </div>
      <section className="section">
        <div className="container editorial-grid">
          <article className="editorial-item">
            <span className="eyebrow">CHUẨN BỊ THÔNG TIN</span>
            <h2>
              Mô tả càng rõ,
              <br />
              trao đổi càng sát.
            </h2>
            <p>
              Cho biết bạn cần làm mới hay sửa chữa, hạng mục nằm trong nhà hay ngoài trời và những
              bất tiện đang gặp. Nếu đã có kích thước hoặc hình tham khảo, bạn có thể đề cập trong
              mô tả để trao đổi thêm qua kênh liên hệ.
            </p>
          </article>
          <article className="editorial-item">
            <span className="eyebrow">CHỦ ĐỘNG KIỂM TRA</span>
            <h3>Thông tin do bạn quyết định gửi.</h3>
            <p>
              Kiểm tra số điện thoại và nội dung trước khi gửi. Trợ lý chỉ hỗ trợ tổng hợp; bạn có
              thể sửa hoặc bỏ những chi tiết không cần thiết. Không nhập mật khẩu, thông tin thanh
              toán hoặc giấy tờ cá nhân vào mô tả.
            </p>
          </article>
          <article className="editorial-item">
            <span className="eyebrow">SAU KHI GỬI</span>
            <h3>Yêu cầu tư vấn chưa phải lịch thi công.</h3>
            <p>
              Thời gian mong muốn giúp làm rõ nhu cầu ban đầu. Phương án, chi phí, khả năng tiếp
              nhận và thời gian thực hiện cần được trao đổi trực tiếp, không được xác nhận tự động
              bởi biểu mẫu.
            </p>
          </article>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <FaqList title="Cần chuẩn bị gì để liên hệ?" items={generalFaqs.slice(0, 4)} />
        </div>
      </section>
    </>
  );
}
