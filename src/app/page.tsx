import { Illustration as Image } from '@/components/illustration';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight, Check, Ruler, Hammer, Layers3 } from 'lucide-react';
import { getPublicServices, getPublicProjects } from '@/lib/content';
import { HeroVideo } from '@/components/hero-video';
import { ContactBand, ServiceCard, ProjectCard } from '@/components/content-cards';
import { IllustrationVideo } from '@/components/illustration-video';
import { FaqList } from '@/components/faq-list';
import { generalFaqs, processSteps } from '@/lib/business-profile';
import { RequestExamples } from '@/components/request-examples';
import { IllustrativeFeedback } from '@/components/illustrative-feedback';
import { LatestArticles } from '@/components/article-cards';
import { LocationLookup } from '@/components/location-lookup';
import { WorkshopContext } from '@/components/workshop-context';
import { WorkMark } from '@/components/work-mark';
export const dynamic = 'force-dynamic';
export default async function Home() {
  const services = await getPublicServices();
  const projects = await getPublicProjects();
  return (
    <>
      <section className="home-hero">
        <HeroVideo />
        <div className="container hero-content">
          <div className="hero-kicker">
            <span />
            CƠ KHÍ BÙI XUÂN ĐỨC
          </div>
          <h1>
            Vững từ kết cấu.
            <br />
            <span>Đẹp trong từng nét.</span>
          </h1>
          <p>
            Gia công cơ khí & thi công hạng mục dân dụng.
            <br />
            Lắng nghe nhu cầu. Chỉn chu từng chi tiết.
          </p>
          <div className="hero-actions">
            <Link href="/services" className="button button-gold">
              Khám phá dịch vụ <ArrowUpRight size={19} />
            </Link>
            <Link href="/contact" className="text-link light">
              Trao đổi nhu cầu <ArrowUpRight size={18} />
            </Link>
          </div>
        </div>
        <div className="hero-bottom container">
          <a href="#services">
            KHÁM PHÁ THÊM <ArrowDown size={15} />
          </a>
          <span>GIA CÔNG · THI CÔNG · HOÀN THIỆN</span>
        </div>
      </section>
      <div className="capability-strip">
        <div className="container">
          <span>
            <Hammer />
            Gia công nhôm & sắt
          </span>
          <span>
            <Layers3 />
            Mái tôn & trần la phông
          </span>
          <span>
            <Ruler />
            Cửa, cổng & hàng rào
          </span>
        </div>
      </div>
      <section className="section" id="services">
        <nav className="container home-directory" aria-label="Khám phá nội dung trang chủ">
          <span>Khám phá nhanh</span>
          <a href="#about-overview">Giới thiệu</a>
          <a href="#work-intake">Tiếp nhận công việc</a>
          <a href="#sample-needs">Nhu cầu mẫu</a>
          <a href="#latest-articles-heading">Kiến thức cơ khí</a>
          <a href="#questions">Câu hỏi thường gặp</a>
        </nav>
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">01 / LĨNH VỰC HOẠT ĐỘNG</span>
              <h2>
                Đúng hạng mục.
                <br />
                Đúng nhu cầu của bạn.
              </h2>
            </div>
            <div>
              <p>
                Từ một chi tiết gia công đến hạng mục hoàn thiện,
                <br className="desktop-only" />
                bắt đầu bằng việc hiểu rõ điều bạn cần.
              </p>
              <Link href="/services" className="text-link">
                Tất cả dịch vụ <ArrowUpRight size={18} />
              </Link>
            </div>
          </div>
          <div className="service-grid">
            {services.map((s, i) => (
              <ServiceCard key={s.id} item={s} index={i} />
            ))}
          </div>
        </div>
      </section>
      <section className="about-section" id="about-overview">
        <div className="container about-split">
          <div className="about-image">
            <Image
              width={1200}
              height={900}
              unoptimized
              src="/images/owner/p21.webp"
              alt="Hệ khung mái đang lắp dựng với dụng cụ và thanh kim loại trên sàn"
              loading="lazy"
            />
            <span className="image-note">Góc nhìn công đoạn dựng khung mái</span>
            <div className="image-corner">
              LÀM TỪ CHI TIẾT
              <br />
              <strong>GIỮ SỰ CHỈN CHU.</strong>
            </div>
          </div>
          <div className="about-copy">
            <span className="eyebrow">02 / CƠ KHÍ BÙI XUÂN ĐỨC</span>
            <h2>
              Mỗi không gian.
              <br />
              Một yêu cầu riêng.
            </h2>
            <p>
              Chúng tôi tiếp nhận nhu cầu gia công và thi công cho nhà ở, không gian sinh hoạt và
              kinh doanh. Mỗi hạng mục bắt đầu từ trao đổi về công năng, hiện trạng và mong muốn của
              bạn.
            </p>
            <ul className="check-list">
              <li>
                <Check />
                Lắng nghe và làm rõ yêu cầu
              </li>
              <li>
                <Check />
                Trao đổi theo từng hạng mục cụ thể
              </li>
              <li>
                <Check />
                Không vội cam kết khi chưa đủ thông tin
              </li>
            </ul>
            <Link className="text-link" href="/about">
              Tìm hiểu về chúng tôi <ArrowUpRight size={19} />
            </Link>
          </div>
        </div>
      </section>
      <section className="section intake-section" id="work-intake">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">KHẢ NĂNG TIẾP NHẬN CÔNG VIỆC</span>
              <h2>
                Hiểu đúng yêu cầu.
                <br />
                Làm rõ phạm vi.
              </h2>
            </div>
            <p>
              Danh mục dịch vụ đã công bố là điểm bắt đầu. Với yêu cầu chuyên biệt, hãy trao đổi để
              xác nhận khả năng tiếp nhận và điều kiện thực hiện.
            </p>
          </div>
          <div className="editorial-grid">
            <article className="editorial-item">
              <WorkMark index={0} />
              <span className="eyebrow">GIA CÔNG MỚI</span>
              <h3>Từ công năng đến chi tiết.</h3>
              <p>
                Cho biết hạng mục dùng ở đâu, kích thước dự kiến và mong muốn về hình thức. Mẫu tham
                khảo giúp diễn đạt ý tưởng; vật liệu và cách liên kết cần được làm rõ riêng.
              </p>
            </article>
            <article className="editorial-item">
              <WorkMark index={3} />
              <span className="eyebrow">SỬA CHỮA, CẢI TẠO</span>
              <h3>Hiện trạng là điểm bắt đầu.</h3>
              <p>
                Mô tả dấu hiệu bất thường, phần muốn giữ lại và phần cần thay đổi. Chưa thể chọn
                phương án chỉ từ một mô tả ngắn; hãy trao đổi bước kiểm tra phù hợp trước.
              </p>
            </article>
            <article className="editorial-item">
              <WorkMark index={2} />
              <span className="eyebrow">NHIỀU HẠNG MỤC</span>
              <h3>Sắp xếp theo nhu cầu sử dụng.</h3>
              <p>
                Nêu thứ tự ưu tiên, khu vực cần duy trì sinh hoạt hoặc kinh doanh và các phần việc
                liên quan. Phạm vi, cách phối hợp và thời gian sẽ được trao đổi khi đủ thông tin.
              </p>
            </article>
          </div>
        </div>
      </section>
      <section className="section" id="inspiration">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">03 / GÓC THAM KHẢO</span>
              <h2>
                Ý tưởng cho
                <br />
                không gian của bạn.
              </h2>
            </div>
            <div>
              <p>
                Quan sát khung, vật liệu và công đoạn,
                <br />
                từ tư liệu thực tế cơ sở cung cấp.
              </p>
              <Link href="/projects" className="text-link">
                Xem thư viện hình ảnh & video <ArrowUpRight size={18} />
              </Link>
            </div>
          </div>
          <div className="inspiration-feature">
            <IllustrationVideo
              src="/video/owner/v8.mp4"
              poster="/images/owner/v8-poster.webp"
              title="Từ khung mái đến phần lợp"
              caption="Các thanh khung và phần mái đã lợp trong một đoạn quay tại hiện trường."
              activation="click"
            />
            <div className="inspiration-copy">
              <span className="eyebrow">KHUNG MÁI · CÔNG ĐOẠN LẮP DỰNG</span>
              <h3>Ý tưởng đẹp bắt đầu từ cách bạn sử dụng.</h3>
              <p>
                Một cánh cổng cần khoảng mở thuận tiện. Một mái che cần quan tâm đến thoát nước và
                khoảng lấy sáng. Một chi tiết kim loại cần hài hòa với tổng thể, đồng thời đáp ứng
                công năng bạn mong muốn.
              </p>
              <p>
                Hãy dùng hình ảnh và video như điểm khởi đầu để chia sẻ sở thích. Kích thước, vật
                liệu và phương án cụ thể vẫn cần được kiểm tra theo từng hạng mục.
              </p>
              <Link href="/projects" className="text-link">
                Tìm góc tham khảo của bạn <ArrowUpRight size={18} />
              </Link>
            </div>
          </div>
          <div className="project-grid">
            {projects.slice(0, 3).map((p) => (
              <ProjectCard item={p} key={p.id} showImage={false} />
            ))}
          </div>
        </div>
      </section>
      <section className="process-section" id="work-process">
        <div className="container">
          <span className="eyebrow">BẮT ĐẦU THẬT ĐƠN GIẢN</span>
          <div className="process-grid">
            <h2>
              Một cuộc trao đổi.
              <br />
              Một bước rõ ràng hơn.
            </h2>
            {processSteps.map((step, index) => (
              <div className="process-step" key={step.title}>
                <WorkMark index={index} />
                <span>0{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section section-tint" id="sample-needs">
        <div className="container">
          <RequestExamples services={services} />
        </div>
      </section>
      <LatestArticles />
      <WorkshopContext />
      <section className="section section-tint" id="questions">
        <div className="container">
          <FaqList
            title="Câu hỏi thường gặp"
            intro="Một vài điều nên biết trước khi chọn dịch vụ hoặc gửi yêu cầu tư vấn."
            items={generalFaqs}
          />
        </div>
      </section>
      <section className="section">
        <div className="container">
          <IllustrativeFeedback services={services} />
        </div>
      </section>
      <div className="section section-tint">
        <div className="container">
          <LocationLookup />
        </div>
      </div>
      <ContactBand />
    </>
  );
}
