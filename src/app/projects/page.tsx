import type { Metadata } from 'next';
import { getPublicProjects } from '@/lib/content';
import { PageIntro } from '@/components/page-intro';
import { ProjectGallery } from '@/components/project-gallery';
import { ContactBand } from '@/components/content-cards';
import { IllustrationVideo } from '@/components/illustration-video';
import { workshopScenes } from '@/lib/workshop-scenes';
export const metadata: Metadata = {
  title: 'Công trình minh họa',
  description: 'Tham khảo hình ảnh minh họa hạng mục mái tôn, cửa cổng và gia công kim loại.',
};
export default async function Projects() {
  const projects = await getPublicProjects();
  return (
    <>
      <PageIntro
        eyebrow="GÓC THAM KHẢO"
        title="Ý tưởng cho không gian của bạn."
        description="Các hình ảnh giúp bạn hình dung hạng mục và chia sẻ mong muốn rõ hơn. Đây là nội dung minh họa, không phải hồ sơ công trình thực tế đã thi công."
        media={workshopScenes.materials}
      />
      <section className="page-content">
        <div className="container">
          <ProjectGallery projects={projects} />
        </div>
      </section>
      <section className="section section-tint">
        <div className="container story-split">
          <div className="prose">
            <span className="eyebrow">THAM KHẢO CÓ ĐỊNH HƯỚNG</span>
            <h2>
              Từ hình ảnh đẹp
              <br />
              đến nhu cầu cụ thể.
            </h2>
            <p>
              Khi xem một mẫu cửa, mái che hay chi tiết kim loại, hãy ghi lại điều bạn thích: đường
              nét thanh thoát, khoảng mở thoáng, sự kín đáo hoặc cách phối với mặt tiền. Những chi
              tiết này giúp cuộc trao đổi có trọng tâm hơn.
            </p>
            <p>
              Mẫu tham khảo cần được điều chỉnh theo kích thước, vị trí và môi trường sử dụng. Không
              nên mặc định vật liệu, liên kết hay cách lắp đặt của một hình minh họa sẽ phù hợp với
              mọi công trình.
            </p>
            <ul className="check-list">
              <li>Chọn hạng mục phù hợp với công năng của không gian.</li>
              <li>Ghi chú kích thước dự kiến và các điểm đang bất tiện.</li>
              <li>Trao đổi trước về hiện trạng, lối tiếp cận và thời gian mong muốn.</li>
            </ul>
          </div>
          <IllustrationVideo
            src="/video/craft-detail.mp4"
            poster="/images/craft-poster.jpg"
            title="Chuyển động của công việc cơ khí"
            caption="Tư liệu minh họa gia công kim loại, giúp hình dung công đoạn; không phải công trình đã thi công của cơ sở."
          />
        </div>
      </section>
      <ContactBand />
    </>
  );
}
