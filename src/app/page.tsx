import { Illustration as Image } from '@/components/illustration';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight, Check, Ruler, Hammer, Layers3 } from 'lucide-react';
import { getPublicServices, getPublicProjects } from '@/lib/content';
import { HeroVideo } from '@/components/hero-video';
import { ContactBand, ServiceCard, ProjectCard } from '@/components/content-cards';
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
            {services.slice(0, 3).map((s, i) => (
              <ServiceCard key={s.id} item={s} index={i} />
            ))}
          </div>
        </div>
      </section>
      <section className="about-section">
        <div className="container about-split">
          <div className="about-image">
            <Image
              width={1200}
              height={900}
              unoptimized
              src="/images/workshop.jpg"
              alt="Ảnh minh họa công việc gia công kim loại"
              loading="lazy"
            />
            <span className="image-note">Ảnh minh họa nghề cơ khí</span>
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
      <section className="section">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">03 / GÓC THAM KHẢO</span>
              <h2>
                Hình dung hạng mục
                <br />
                cho không gian của bạn.
              </h2>
            </div>
            <div>
              <p>
                Các hình ảnh minh họa để tham khảo ý tưởng,
                <br />
                không phải hồ sơ công trình đã thi công.
              </p>
              <Link href="/projects" className="text-link">
                Xem công trình minh họa <ArrowUpRight size={18} />
              </Link>
            </div>
          </div>
          <div className="project-grid">
            {projects.slice(0, 3).map((p) => (
              <ProjectCard item={p} key={p.id} />
            ))}
          </div>
        </div>
      </section>
      <section className="process-section">
        <div className="container">
          <span className="eyebrow">BẮT ĐẦU THẬT ĐƠN GIẢN</span>
          <div className="process-grid">
            <h2>
              Một cuộc trao đổi.
              <br />
              Một bước rõ ràng hơn.
            </h2>
            {[
              ['01', 'Chia sẻ nhu cầu', 'Mô tả hạng mục, hiện trạng và điều bạn mong muốn.'],
              [
                '02',
                'Làm rõ thông tin',
                'Bổ sung khu vực, kích thước hoặc thời gian dự kiến nếu có.',
              ],
              ['03', 'Kết nối tư vấn', 'Gửi yêu cầu để tiếp tục trao đổi về phương án phù hợp.'],
            ].map(([n, t, d]) => (
              <div className="process-step" key={n}>
                <span>{n}</span>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <ContactBand />
    </>
  );
}
