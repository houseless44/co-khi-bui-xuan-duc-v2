import { describe, expect, it } from 'vitest';
import { initialContent } from '../../src/lib/fixtures';
import {
  contactInputSchema,
  contentDraftSchema,
  contentMutationSchema,
  idempotencyKeySchema,
} from '../../src/lib/validation';

const contact = {
  name: ' Nguyen An ',
  phone: '0912345678',
  serviceId: 'service-1',
  serviceRevision: 1,
  description: ' Can tu van ',
};

describe('contact validation', () => {
  it('normalizes Vietnamese mobile numbers and trims fields with optional blanks', () => {
    expect(contactInputSchema.parse(contact)).toEqual({
      ...contact,
      name: 'Nguyen An',
      phone: '+84912345678',
      description: 'Can tu van',
      location: '',
      timeframe: '',
    });
  });

  it('accepts Vietnamese landlines and international-form Vietnamese numbers', () => {
    expect(contactInputSchema.parse({ ...contact, phone: '02838221234' }).phone).toBe(
      '+842838221234',
    );
    expect(contactInputSchema.parse({ ...contact, phone: '+84 912 345 678' }).phone).toBe(
      '+84912345678',
    );
  });

  it.each(['', '   ', '123456789', '+14155552671', 'Call 0912345678', '0912345678 ext. 12'])(
    'rejects invalid or unsupported phones: %s',
    (phone) => {
      expect(contactInputSchema.safeParse({ ...contact, phone }).success).toBe(false);
    },
  );

  it.each([
    { name: ' ' },
    { name: 'a'.repeat(121) },
    { description: '\n ' },
    { description: 'a'.repeat(2001) },
    { phone: ' '.repeat(31) + '0912345678' },
    { location: 'a'.repeat(161) },
    { timeframe: 'a'.repeat(161) },
    { serviceRevision: 0 },
    { serviceRevision: 1.5 },
    { serviceId: '' },
    { transcript: 'Do not store' },
  ])('rejects invalid contact shapes %j', (patch) => {
    expect(contactInputSchema.safeParse({ ...contact, ...patch }).success).toBe(false);
  });

  it('accepts bounded trimmed optional fields and rejects null', () => {
    expect(
      contactInputSchema.parse({ ...contact, location: ' Hue ', timeframe: ' Cuoi tuan ' }),
    ).toMatchObject({ location: 'Hue', timeframe: 'Cuoi tuan' });
    expect(contactInputSchema.safeParse({ ...contact, location: null }).success).toBe(false);
  });

  it('requires bounded idempotency tokens without whitespace', () => {
    expect(idempotencyKeySchema.safeParse('contact-0123456789').success).toBe(true);
    for (const key of ['', 'short', 'a'.repeat(101), ' '.repeat(16), 'a'.repeat(16) + ' ']) {
      expect(idempotencyKeySchema.safeParse(key).success).toBe(false);
    }
  });
});

describe('CMS validation', () => {
  const draft = initialContent()[0].draft;

  it('accepts existing drafts and optional empty project scope', () => {
    expect(contentDraftSchema.parse(draft)).toEqual(draft);
    const withoutScope = Object.fromEntries(
      Object.entries(draft).filter(([key]) => key !== 'scope'),
    );
    expect(contentDraftSchema.parse(withoutScope).scope).toEqual([]);
  });

  it.each([
    'https://example.com/a.jpg',
    '//example.com/a.jpg',
    'javascript:alert(1)',
    '/images/../secret.jpg',
    '/images/%2e%2e/a.jpg',
    '/images/a.svg',
    '/images/a.html',
    '/images/a.jpg?x=1',
    '/images\\a.jpg',
  ])('rejects unsafe image paths: %s', (image) => {
    expect(contentDraftSchema.safeParse({ ...draft, image }).success).toBe(false);
  });

  it('accepts local raster images and gated media identifiers', () => {
    expect(contentDraftSchema.safeParse({ ...draft, image: '/photos/image.v2.webp' }).success).toBe(
      true,
    );
    expect(contentDraftSchema.safeParse({ ...draft, image: '/api/media/asset-123' }).success).toBe(
      true,
    );
  });

  it.each([
    { title: ' ' },
    { title: 'a'.repeat(121) },
    { slug: 'Bad-Slug' },
    { slug: 'bad--slug' },
    { summary: 'a'.repeat(281) },
    { description: 'a'.repeat(6001) },
    { category: 'a'.repeat(81) },
    { scope: Array.from({ length: 13 }, () => 'item') },
    { scope: [' '] },
    { scope: ['a'.repeat(281)] },
    { published: true },
  ])('rejects invalid or extra draft fields %j', (patch) => {
    expect(contentDraftSchema.safeParse({ ...draft, ...patch }).success).toBe(false);
  });

  it('requires a draft only for saving and rejects mutation extras', () => {
    expect(contentMutationSchema.safeParse({ action: 'save', version: 1 }).success).toBe(false);
    expect(contentMutationSchema.safeParse({ action: 'publish', version: 1, draft }).success).toBe(
      false,
    );
    expect(contentMutationSchema.safeParse({ action: 'publish', version: 0 }).success).toBe(false);
    expect(
      contentMutationSchema.safeParse({ action: 'publish', version: 1, injected: true }).success,
    ).toBe(false);
  });
});
