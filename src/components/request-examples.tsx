'use client';
import { useRouter } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import type { PublicContent } from '@/lib/types';
import { createScenarioPrefill, requestExamplesForServices } from '@/lib/illustrative-scenarios';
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
  const available = serviceId ? services.filter((service) => service.id === serviceId) : services;
  const examples = requestExamplesForServices(available);
  if (!examples.length) return null;
  return (
    <ManualCarousel
      title="Bạn đang gặp tình huống nào?"
      description="Tình huống minh họa giúp bạn bắt đầu mô tả nhu cầu. Bạn được sửa toàn bộ nội dung mẫu trước khi chủ động gửi."
    >
      {examples.map((example) => (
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
            <p className="example-service">Dịch vụ: {available.find(service => service.id === example.serviceId)?.title}</p>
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
  );
}
