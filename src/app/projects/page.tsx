import type { Metadata } from 'next';
import { getPublicProjects } from '@/lib/content';
import { PageIntro } from '@/components/page-intro';
import { ProjectGallery } from '@/components/project-gallery';
import { ContactBand } from '@/components/content-cards';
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
      />
      <section className="page-content">
        <div className="container">
          <ProjectGallery projects={projects} />
        </div>
      </section>
      <ContactBand />
    </>
  );
}
