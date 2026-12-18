import { describe, expect, it } from 'vitest';
import { DomainStore } from '../../src/lib/domain';
import {
  guideAnchor,
  relatedPublishedService,
  workshopGuides,
} from '../../src/lib/workshop-guides';

describe('static educational guides', () => {
  it('keeps guide anchors unique and inside the existing about route', () => {
    const anchors = workshopGuides.map((guide) => guideAnchor(guide.slug));
    expect(new Set(anchors).size).toBe(anchors.length);
    expect(anchors.every((anchor) => /^guide-[a-z0-9-]+$/.test(anchor))).toBe(true);
    expect(workshopGuides.every((guide) => guide.details.length >= 2)).toBe(true);
    expect(workshopGuides.every((guide) => guide.image.startsWith('/images/'))).toBe(true);
  });

  it('only links related services present in the current public catalog', () => {
    const store = new DomainStore();
    const services = store.getPublic('service');
    const roofGuide = workshopGuides.find((guide) => guide.serviceSlug === 'mai-ton')!;
    expect(relatedPublishedService(roofGuide, services)?.slug).toBe('mai-ton');
    const roof = store.listContent('service').find((service) => service.draft.slug === 'mai-ton')!;
    store.mutateContent(roof.id, { action: 'hide', version: roof.version });
    expect(relatedPublishedService(roofGuide, store.getPublic('service'))).toBeUndefined();
    expect(relatedPublishedService(roofGuide, [])).toBeUndefined();
  });

  it('does not treat a matching project or renamed service as an available service', () => {
    const service = new DomainStore().getPublic('service')[0];
    const guide = workshopGuides.find((entry) => entry.serviceSlug === service.slug)!;
    expect(relatedPublishedService(guide, [{ ...service, kind: 'project' }])).toBeUndefined();
    expect(relatedPublishedService(guide, [{ ...service, slug: 'dich-vu-khac' }])).toBeUndefined();
    expect(relatedPublishedService(workshopGuides[5], [service])).toBeUndefined();
  });
});
