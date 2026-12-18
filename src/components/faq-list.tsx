import type { FaqItem } from '@/lib/types';

export function FaqList({
  items,
  title = 'Những điều bạn thường muốn biết',
  intro,
}: {
  items: FaqItem[];
  title?: string;
  intro?: string;
}) {
  if (!items.length) return null;
  return (
    <section className="faq-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">GIẢI ĐÁP TRƯỚC KHI BẮT ĐẦU</span>
          <h2>{title}</h2>
          {intro && <p>{intro}</p>}
        </div>
      </div>
      <div className="faq-list">
        {items.map((item, index) => (
          <details className="faq-item" key={`${index}-${item.question}`}>
            <summary>
              {item.question}
              <span aria-hidden="true">+</span>
            </summary>
            <div className="faq-answer">
              <p>{item.answer}</p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
