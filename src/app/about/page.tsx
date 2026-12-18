import { Illustration as Image } from '@/components/illustration';
import type { Metadata } from 'next';
import { Check } from 'lucide-react';
import { PageIntro } from '@/components/page-intro';
import { ContactBand } from '@/components/content-cards';
import { IllustrationVideo } from '@/components/illustration-video';
import { FaqList } from '@/components/faq-list';
import { businessProfile, processSteps, generalFaqs } from '@/lib/business-profile';
import { getPublicServices } from '@/lib/content';
import { WorkshopGuides } from '@/components/workshop-guides';
import { workshopScenes } from '@/lib/workshop-scenes';
import { WorkshopContext } from '@/components/workshop-context';
export const metadata: Metadata = {
  title: 'Giới thiệu',
  description: 'Tìm hiểu lĩnh vực gia công và thi công của Cơ khí Bùi Xuân Đức.',
};
export default async function About() {
  const services = await getPublicServices();
  return (
    <>
      <PageIntro
        eyebrow="VỀ BÙI XUÂN ĐỨC"
        title="Làm từ chi tiết. Giữ sự chỉn chu."
        description="Cơ khí không chỉ là vật liệu và kết cấu. Đó còn là cách một hạng mục phù hợp với nhu cầu và không gian sử dụng."
        media={workshopScenes.workers}
      />
      <section className="section">
        <div className="container about-split">
          <div className="about-image">
            <Image
              width={1200}
              height={900}
              unoptimized
              src="/images/owner/p6.webp"
              alt="Bố cục trần sáng màu và cụm đèn giữa phòng"
            />
            <span className="image-note">Chi tiết trần và bố cục chiếu sáng</span>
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
      <section className="section section-tint" aria-labelledby="people-heading">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">CON NGƯỜI PHÍA SAU CÔNG VIỆC</span>
              <h2 id="people-heading">Anh Đức và gia đình.</h2>
            </div>
            <p>
              Bên cạnh các hạng mục cơ khí là câu chuyện về người làm nghề và gia đình. Những hình
              ảnh dưới đây được gia đình lựa chọn để giới thiệu anh Đức trong đời thường.
            </p>
          </div>
          <div className="context-scene-grid">
            {[
              ['p1', 'Anh Đức tại một sự kiện'],
              ['p4', 'Anh Đức cùng người thợ'],
              ['p16', 'Gia đình anh Đức'],
            ].map(([id, caption]) => (
              <figure className="context-scene" key={id}>
                <div className="context-scene-image">
                  <Image
                    src={`/images/owner/${id}.webp`}
                    alt={caption}
                    width={1200}
                    height={1200}
                    loading="lazy"
                    style={{ objectFit: 'contain' }}
                  />
                </div>
                <figcaption>
                  <strong>{caption}</strong>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
      <section className="section section-tint">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">CÁCH CHÚNG TÔI TIẾP NHẬN</span>
              <h2>
                Rõ công việc.
                <br />
                Rõ bước tiếp theo.
              </h2>
            </div>
            <p>
              Một hạng mục phù hợp cần cân bằng công năng, hình thức và điều kiện sử dụng. Thông tin
              trên website giúp bạn chuẩn bị; phương án cụ thể cần được làm rõ trong trao đổi trực
              tiếp.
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
        <div className="container story-split">
          <IllustrationVideo
            src="/video/owner/v7.mp4"
            poster="/images/owner/v7-poster.webp"
            title="Quan sát công đoạn làm trần"
            caption="Giàn thao tác, hệ khung và các tấm trần trong quá trình lắp đặt."
            activation="click"
          />
          <div className="prose">
            <span className="eyebrow">GIÁ TRỊ CỦA TỪNG CHI TIẾT</span>
            <h2>Công năng đi cùng sự hài hòa.</h2>
            <p>
              Cửa cổng cần thuận tiện khi đóng mở. Mái che cần được xem xét cùng hướng thoát nước.
              Trần hoàn thiện cần tính đến hệ thống phía trên và điều kiện ẩm. Mỗi chi tiết đều liên
              quan đến cách bạn sử dụng không gian hằng ngày.
            </p>
            <p>
              Vì vậy, khi trao đổi, hãy cho biết vị trí lắp đặt, hiện trạng và điều bạn muốn cải
              thiện. Hình tham khảo là điểm bắt đầu để diễn đạt mong muốn, không thay thế việc kiểm
              tra kích thước và điều kiện thực tế.
            </p>
            <p>
              <strong>Địa chỉ liên hệ:</strong> {businessProfile.address}
            </p>
          </div>
        </div>
      </section>
      <section className="section section-tint">
        <div className="container">
          <FaqList title="Tìm hiểu trước khi trao đổi" items={generalFaqs.slice(0, 4)} />
        </div>
      </section>
      <WorkshopGuides services={services} />
      <WorkshopContext />
      <ContactBand />
    </>
  );
}
