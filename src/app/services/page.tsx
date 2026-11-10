import type { Metadata } from 'next';
import { getPublicServices } from '@/lib/content';
import { PageIntro } from '@/components/page-intro';
import { ContactBand, ServiceCard } from '@/components/content-cards';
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
      <ContactBand />
    </>
  );
}
