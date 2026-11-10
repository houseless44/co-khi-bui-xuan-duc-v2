'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { PublicContent } from '@/lib/types';
import {
  createScenarioPrefill,
  requestExamplesForServices,
  requestAudienceLabels,
  type RequestAudience,
} from '@/lib/illustrative-scenarios';
import { Illustration } from './illustration';
import { ManualCarousel } from './manual-carousel';
import { useContactHandoff } from './providers';

export function RequestExamples({
  services,
  serviceId,
}: {
  services: PublicContent[];
  serviceId?: string;
}) {
  const { setPrefill } = useContactHandoff();
  const router = useRouter();
  const [audience, setAudience] = useState<RequestAudience | 'all'>('all');
  const available = serviceId ? services.filter((service) => service.id === serviceId) : services;
  const examples = requestExamplesForServices(available);
  const audiences = (Object.keys(requestAudienceLabels) as RequestAudience[]).filter((group) =>
    examples.some((example) => example.audience === group),
  );
  // If a CMS publication disappears, never leave a stale filter showing an empty carousel.
  const selectedAudience = audiences.includes(audience as RequestAudience) ? audience : 'all';
  const visibleExamples =
    serviceId || selectedAudience === 'all'
      ? examples
      : examples.filter((example) => example.audience === selectedAudience);
  if (!examples.length) return null;
  return (
    <div className="request-example-browser">
      {!serviceId && (
        <fieldset className="audience-filters">
          <legend>Nhóm nhu cầu minh họa</legend>
          <p className="audience-note">
            Chọn bối cảnh gần với nhu cầu của bạn. Đây là các tình huống giả lập, không phải yêu cầu
            đã nhận từ khách hàng.
          </p>
          <div className="filter-row">
            <button
              type="button"
              aria-pressed={selectedAudience === 'all'}
              onClick={() => setAudience('all')}
            >
              Tất cả
            </button>
            {audiences.map((group) => (
              <button
                key={group}
                type="button"
                aria-pressed={selectedAudience === group}
                onClick={() => setAudience(group)}
              >
                {requestAudienceLabels[group]}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <ManualCarousel
        key={serviceId ?? selectedAudience}
        title="Bạn đang gặp tình huống nào?"
        description="Tình huống minh họa giúp bạn bắt đầu mô tả nhu cầu. Bạn được sửa toàn bộ nội dung mẫu trước khi chủ động gửi."
      >
        {visibleExamples.map((example) => (
          <article className="request-example" key={example.id}>
            <div className="example-image">
              <Illustration
                src={example.image}
                alt={`Ảnh minh họa: ${example.title}`}
                width={900}
                height={640}
                unoptimized
                loading="lazy"
              />
              <span className="image-note">Ảnh minh họa</span>
            </div>
            <div className="example-copy">
              <span className="eyebrow">Tình huống minh họa</span>
              <p className="audience-note">
                Nhóm nhu cầu minh họa: {requestAudienceLabels[example.audience]}
              </p>
              <p className="example-service">
                Dịch vụ: {available.find((service) => service.id === example.serviceId)?.title}
              </p>
              <h3>{example.title}</h3>
              <p>{example.need}</p>
              <blockquote>{example.description}</blockquote>
              <button
                type="button"
                className="button button-navy"
                onClick={() => {
                  const prefill = createScenarioPrefill(example.id, available);
                  if (!prefill) return;
                  setPrefill(prefill);
                  router.push('/contact');
                }}
              >
                Tôi có nhu cầu tương tự <ArrowUpRight size={18} />
              </button>
              <p className="note">
                Chỉ chuẩn bị biểu mẫu; chưa gửi yêu cầu, chưa xác nhận phương án.
              </p>
            </div>
          </article>
        ))}
      </ManualCarousel>
    </div>
  );
}
