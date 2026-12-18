import { workshopScenes } from '@/lib/workshop-scenes';
import './workshop-context.css';
import { WorkMark } from './work-mark';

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
      <figcaption>
        <WorkMark index={scene === 'workshop' ? 0 : scene === 'consultation' ? 1 : 2} />
        <strong>{media.caption}</strong>
        <span>{media.description}</span>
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
            <span className="eyebrow">TỪ XƯỞNG ĐẾN HẠNG MỤC</span>
            <h2 id="workshop-context-title">
              Từ cuộc trao đổi
              <br />
              đến từng công đoạn.
            </h2>
          </div>
          <p>
            Quan sát các khung tại xưởng, hệ mái đang lắp dựng và vật tư được tập kết. Mỗi góc chụp
            giúp làm rõ một phần việc để bạn chuẩn bị câu hỏi và trao đổi nhu cầu cụ thể hơn.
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
