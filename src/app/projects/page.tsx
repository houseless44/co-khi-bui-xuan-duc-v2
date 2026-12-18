import type { Metadata } from 'next';
import { getPublicProjects } from '@/lib/content';
import { PageIntro } from '@/components/page-intro';
import { ProjectGallery } from '@/components/project-gallery';
import { ContactBand } from '@/components/content-cards';
import { IllustrationVideo } from '@/components/illustration-video';
import { workshopScenes } from '@/lib/workshop-scenes';
import { OwnerMediaGallery } from '@/components/owner-media-gallery';
export const metadata: Metadata = {
  title: 'Công trình & thư viện tư liệu',
  description: 'Hình ảnh và video cơ sở cung cấp về khung mái, vật tư, cửa cuốn và trần.',
};
export default async function Projects() {
  const projects = await getPublicProjects();
  return (
    <>
      <PageIntro
        eyebrow="CÔNG VIỆC QUA HÌNH ẢNH"
        title="Vật liệu, công đoạn và góc nhìn thực tế."
        description="Tư liệu cơ sở cung cấp về khung tại xưởng, mái đang lắp dựng, cửa cuốn và các bề mặt trần. Xem từng nhóm để trao đổi rõ hơn về hạng mục bạn cần."
        media={workshopScenes.materials}
      />
      <OwnerMediaGallery />
      <section className="page-content" aria-label="Mẫu tham khảo trong CMS">
        <div className="container">
          <h2>Mẫu tham khảo trong CMS</h2>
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
            src="/video/owner/v4.mp4"
            poster="/images/owner/v4-poster.webp"
            title="Quan sát phần mái đang lợp"
            caption="Phần khung còn hở và các hàng vật liệu lợp màu đỏ trong cùng đoạn quay."
            activation="click"
          />
        </div>
      </section>
      <ContactBand />
    </>
  );
}
