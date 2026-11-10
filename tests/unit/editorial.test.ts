import { describe, expect, it } from 'vitest';
import { contentDraftSchema } from '../../src/lib/validation';
import { DomainStore } from '../../src/lib/domain';
import { initialContent } from '../../src/lib/fixtures';

describe('published service editorial content', () => {
  const draft = {
    ...initialContent()[0].draft,
    sections: [{ heading: 'Phạm vi công việc', body: 'Làm rõ nhu cầu và điều kiện sử dụng.' }],
    faqs: [{ question: 'Cần chuẩn bị gì?', answer: 'Mô tả nhu cầu và kích thước dự kiến nếu có.' }],
  };
  it('validates structured sections and FAQs rather than accepting arbitrary markup fields', () => {
    expect(contentDraftSchema.safeParse(draft).success).toBe(true);
    expect(
      contentDraftSchema.safeParse({ ...draft, faqs: [{ question: ' ', answer: 'test' }] }).success,
    ).toBe(false);
    expect(
      contentDraftSchema.safeParse({
        ...draft,
        sections: [{ heading: 'Test', body: 'Test', html: '<script/>' }],
      }).success,
    ).toBe(false);
    expect(
      contentDraftSchema.safeParse({ ...draft, faqs: Array(7).fill(draft.faqs[0]) }).success,
    ).toBe(false);
  });
  it('keeps FAQ edits private until publication, and hides them with their service', () => {
    const store = new DomainStore();
    store.mutateContent('service-1', { action: 'save', version: 1, draft });
    expect(store.getPublic('service')[0].faqs).not.toEqual(draft.faqs);
    store.mutateContent('service-1', { action: 'publish', version: 2 });
    expect(store.getPublic('service')[0].faqs).toEqual(draft.faqs);
    store.mutateContent('service-1', { action: 'hide', version: 3 });
    expect(
      store.getPublic('service').find((service) => service.id === 'service-1'),
    ).toBeUndefined();
  });
});
