import { Illustration as Image } from '@/components/illustration';
import type { Metadata } from 'next';
import { Check } from 'lucide-react';
import { PageIntro } from '@/components/page-intro';
import { ContactBand } from '@/components/content-cards';
export const metadata: Metadata = {
  title: 'Giới thiệu',
  description: 'Tìm hiểu lĩnh vực gia công và thi công của Cơ khí Bùi Xuân Đức.',
};
export default function About() {
  return (
    <>
      <PageIntro
        eyebrow="VỀ BÙI XUÂN ĐỨC"
        title="Làm từ chi tiết. Giữ sự chỉn chu."
        description="Cơ khí không chỉ là vật liệu và kết cấu. Đó còn là cách một hạng mục phù hợp với nhu cầu và không gian sử dụng."
      />
      <section className="section">
        <div className="container about-split">
          <div className="about-image">
            <Image
              width={1200}
              height={900}
              unoptimized
              src="/images/workshop.jpg"
              alt="Ảnh minh họa công việc cơ khí"
            />
            <span className="image-note">Ảnh minh họa nghề cơ khí</span>
          </div>
          <div className="about-copy">
            <span className="eyebrow">ĐỊNH HƯỚNG DỊCH VỤ</span>
            <h2>
              Bắt đầu bằng
              <br />
              việc lắng nghe.
            </h2>
            <p>
              Cơ khí Bùi Xuân Đức giới thiệu các hạng mục hàn nhôm, hàn sắt, mái tôn, trần la phông,
              cửa cổng và hàng rào. Website kết nối nhu cầu ban đầu với bước trao đổi trực tiếp để
              làm rõ công việc.
            </p>
            <p>
              Chúng tôi không đưa ra phương án hay cam kết khi chưa đủ thông tin. Mỗi nhu cầu cần
              được hiểu trong điều kiện thực tế của hạng mục.
            </p>
            <ul className="check-list">
              <li>
                <Check />
                Thông tin dịch vụ rõ ràng
              </li>
              <li>
                <Check />
                Tiếp nhận yêu cầu theo từng hạng mục
              </li>
              <li>
                <Check />
                Tôn trọng nhu cầu và dữ liệu của người liên hệ
              </li>
            </ul>
          </div>
        </div>
      </section>
      <ContactBand />
    </>
  );
}
