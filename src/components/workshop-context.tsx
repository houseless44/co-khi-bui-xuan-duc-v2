import { Illustration } from './illustration';
import { workshopScenes } from '@/lib/workshop-scenes';
import './workshop-context.css';

export function ContextScene({
  scene,
  compact = false,
}: {
  scene: keyof typeof workshopScenes;
  compact?: boolean;
}) {
  const media = workshopScenes[scene];
  return (
    <figure className={`context-scene${compact ? ' context-scene--compact' : ''}`}>
      <div className="context-scene-image">
        <Illustration
          src={media.src}
          alt={media.alt}
          width={1200}
          height={800}
          loading="lazy"
          sizes="(max-width: 760px) 100vw, 40vw"
        />
      </div>
      <figcaption>
        <strong>{media.caption}</strong>
        <span>
          Hình ảnh minh họa, không phải tư liệu cơ sở, nhân viên hoặc khách hàng Bùi Xuân Đức.
        </span>
      </figcaption>
    </figure>
  );
}

export function WorkshopContext() {
  return (
    <section className="section workshop-context" aria-labelledby="workshop-context-title">
      <div className="container">
        <div className="section-heading">
          <div>
            <span className="eyebrow">BỐI CẢNH NGHỀ CƠ KHÍ</span>
            <h2 id="workshop-context-title">
              Từ cuộc trao đổi
              <br />
              đến từng công đoạn.
            </h2>
          </div>
          <p>
            Hình dung không gian làm việc, cách trao đổi yêu cầu và khâu chuẩn bị vật tư qua các
            hình ảnh tham khảo. Đây không phải hồ sơ năng lực hay tư liệu hoạt động thực tế của cơ
            sở.
          </p>
        </div>
        <div className="context-scene-grid">
          <ContextScene scene="workshop" />
          <ContextScene scene="consultation" />
          <ContextScene scene="materials" />
        </div>
      </div>
    </section>
  );
}
