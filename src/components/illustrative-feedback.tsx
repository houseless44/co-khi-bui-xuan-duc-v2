'use client';
import { Quote } from 'lucide-react';
import type { PublicContent } from '@/lib/types';
import { feedbackForServices } from '@/lib/illustrative-scenarios';
import { ManualCarousel } from './manual-carousel';

export function IllustrativeFeedback({
  services,
  serviceId,
}: {
  services: PublicContent[];
  serviceId?: string;
}) {
  const items = feedbackForServices(
    serviceId ? services.filter((service) => service.id === serviceId) : services,
  );
  if (!items.length) return null;
  return (
    <ManualCarousel
      title="Đánh giá và phản hồi"
      description="Phản hồi giả lập minh họa: câu viết mẫu về kỳ vọng sử dụng website, không phải đánh giá hay xác nhận công trình từ khách hàng thực tế."
    >
      {items.map((item) => (
        <figure className="illustrative-quote" key={item.id}>
          <span className="eyebrow">Phản hồi giả lập minh họa</span>
          <Quote aria-hidden="true" size={32} />
          <blockquote>{item.quote}</blockquote>
          <figcaption>{item.context} · Kịch bản tham khảo</figcaption>
        </figure>
      ))}
    </ManualCarousel>
  );
}
