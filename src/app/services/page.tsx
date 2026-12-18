import type { Metadata } from 'next';
import { getPublicServices } from '@/lib/content';
import { PageIntro } from '@/components/page-intro';
import { ContactBand, ServiceCard } from '@/components/content-cards';
import { FaqList } from '@/components/faq-list';
import { generalFaqs, processSteps } from '@/lib/business-profile';
import { workshopScenes } from '@/lib/workshop-scenes';
export const metadata: Metadata = {
  title: 'Dịch vụ cơ khí & thi công',
  description: 'Khám phá dịch vụ hàn nhôm, hàn sắt, mái tôn, trần la phông, cửa, cổng và hàng rào.',
};
export default async function Services() {
  const data = await getPublicServices();
  return (
    <>
      <PageIntro
        eyebrow="LĨNH VỰC HOẠT ĐỘNG"
        title="Giải pháp cho từng hạng mục."
        description="Khám phá các dịch vụ gia công và thi công. Mỗi yêu cầu được bắt đầu bằng việc làm rõ nhu cầu, công năng và hiện trạng."
        media={workshopScenes.workshop}
      />
      <section className="page-content">
        <div className="container">
          {data.length ? (
            <div className="service-grid">
              {data.map((item, index) => (
                <ServiceCard key={item.id} item={item} index={index} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              Chưa có dịch vụ được công bố. Bạn vẫn có thể trao đổi nhu cầu qua trang Liên hệ.
            </div>
          )}
        </div>
      </section>
      <section className="section section-tint">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">TỪ NHU CẦU ĐẾN PHƯƠNG ÁN</span>
              <h2>Hiểu rõ trước khi bắt đầu.</h2>
            </div>
            <p>
              Vật liệu, kích thước và điều kiện lắp đặt ảnh hưởng đến cách thực hiện. Một cuộc trao
              đổi rõ ràng giúp tránh chọn hạng mục chỉ dựa trên hình ảnh.
            </p>
          </div>
          <div className="editorial-grid">
            {processSteps.map((step, index) => (
              <article className="editorial-item" key={step.title}>
                <span className="eyebrow">0{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <FaqList
            title="Trước khi chọn dịch vụ"
            intro="Những câu hỏi giúp bạn chuẩn bị thông tin và trao đổi đúng trọng tâm."
            items={generalFaqs}
          />
        </div>
      </section>
      <ContactBand />
    </>
  );
}
