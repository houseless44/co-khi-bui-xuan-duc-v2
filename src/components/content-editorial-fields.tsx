'use client';
import { useId } from 'react';
import type { ContentDraft } from '@/lib/types';

export function ContentEditorialFields({
  value,
  onChange,
}: {
  value: ContentDraft;
  onChange: (draft: ContentDraft) => void;
}) {
  const prefix = useId();
  const sections = value.sections ?? [];
  const faqs = value.faqs ?? [];
  return (
    <>
      <fieldset className="editorial-fields">
        <legend>Nội dung tư vấn chi tiết</legend>
        <p className="note">
          Tối đa 6 phần. Nội dung này chỉ xuất hiện theo phiên bản được xuất bản.
        </p>
        {sections.map((section, index) => (
          <div className="editorial-field-group" key={index}>
            <div className="field">
              <label htmlFor={`${prefix}-section-heading-${index}`}>Tiêu đề phần {index + 1}</label>
              <input
                id={`${prefix}-section-heading-${index}`}
                value={section.heading}
                maxLength={120}
                onChange={(event) =>
                  onChange({
                    ...value,
                    sections: sections.map((item, i) =>
                      i === index ? { ...item, heading: event.target.value } : item,
                    ),
                  })
                }
              />
            </div>
            <div className="field">
              <label htmlFor={`${prefix}-section-body-${index}`}>Nội dung phần {index + 1}</label>
              <textarea
                id={`${prefix}-section-body-${index}`}
                value={section.body}
                rows={5}
                maxLength={1200}
                onChange={(event) =>
                  onChange({
                    ...value,
                    sections: sections.map((item, i) =>
                      i === index ? { ...item, body: event.target.value } : item,
                    ),
                  })
                }
              />
            </div>
            <button
              type="button"
              className="button button-outline"
              onClick={() =>
                onChange({ ...value, sections: sections.filter((_, i) => i !== index) })
              }
            >
              Bỏ phần {index + 1}
            </button>
          </div>
        ))}
        <button
          type="button"
          className="button button-outline"
          disabled={sections.length >= 6}
          onClick={() => onChange({ ...value, sections: [...sections, { heading: '', body: '' }] })}
        >
          Thêm phần nội dung
        </button>
      </fieldset>
      <fieldset className="editorial-fields">
        <legend>Câu hỏi thường gặp</legend>
        <p className="note">
          Tối đa 6 câu. Chỉ ghi thông tin đã được kiểm tra; không tự thêm giá hoặc cam kết.
        </p>
        {faqs.map((faq, index) => (
          <div className="editorial-field-group" key={index}>
            <div className="field">
              <label htmlFor={`${prefix}-faq-question-${index}`}>Câu hỏi {index + 1}</label>
              <input
                id={`${prefix}-faq-question-${index}`}
                value={faq.question}
                maxLength={200}
                onChange={(event) =>
                  onChange({
                    ...value,
                    faqs: faqs.map((item, i) =>
                      i === index ? { ...item, question: event.target.value } : item,
                    ),
                  })
                }
              />
            </div>
            <div className="field">
              <label htmlFor={`${prefix}-faq-answer-${index}`}>Trả lời câu hỏi {index + 1}</label>
              <textarea
                id={`${prefix}-faq-answer-${index}`}
                value={faq.answer}
                rows={4}
                maxLength={900}
                onChange={(event) =>
                  onChange({
                    ...value,
                    faqs: faqs.map((item, i) =>
                      i === index ? { ...item, answer: event.target.value } : item,
                    ),
                  })
                }
              />
            </div>
            <button
              type="button"
              className="button button-outline"
              onClick={() => onChange({ ...value, faqs: faqs.filter((_, i) => i !== index) })}
            >
              Bỏ câu hỏi {index + 1}
            </button>
          </div>
        ))}
        <button
          type="button"
          className="button button-outline"
          disabled={faqs.length >= 6}
          onClick={() => onChange({ ...value, faqs: [...faqs, { question: '', answer: '' }] })}
        >
          Thêm câu hỏi
        </button>
      </fieldset>
    </>
  );
}
