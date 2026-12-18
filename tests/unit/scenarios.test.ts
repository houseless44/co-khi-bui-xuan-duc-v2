import { describe, expect, it } from 'vitest';
import { DomainStore } from '../../src/lib/domain';
import {
  requestExamplesForServices,
  feedbackForServices,
  createScenarioPrefill,
} from '../../src/lib/illustrative-scenarios';

describe('illustrative examples and contact handoff', () => {
  it('assigns illustrative audience groups without restoring hidden or repurposed topics', () => {
    const store = new DomainStore();
    const examples = requestExamplesForServices(store.getPublic('service'));
    expect(examples.map(({ id, audience }) => [id, audience])).toEqual([
      ['roof-leak', 'household'],
      ['new-gate', 'household'],
      ['ceiling', 'household'],
      ['door-repair', 'shop'],
      ['fence', 'business'],
      ['carport', 'business'],
    ]);
    const steel = store.listContent('service').find((item) => item.id === 'service-2')!;
    store.mutateContent(steel.id, { action: 'hide', version: steel.version });
    expect(
      requestExamplesForServices(store.getPublic('service')).some(
        (item) => item.audience === 'shop',
      ),
    ).toBe(false);
    const repurposed = store
      .getPublic('service')
      .map((service) => ({ ...service, slug: 'new-topic' }));
    expect(requestExamplesForServices(repurposed)).toEqual([]);
  });
  it('suppresses curated samples when a CMS service is repurposed', () => {
    const services = new DomainStore()
      .getPublic('service')
      .map((service) => ({ ...service, title: 'Dịch vụ khác', slug: 'dich-vu-khac' }));
    expect(requestExamplesForServices(services)).toEqual([]);
    expect(feedbackForServices(services)).toEqual([]);
    expect(createScenarioPrefill('roof-leak', services)).toBeUndefined();
  });
  it('only offers examples and feedback for currently published services', () => {
    const store = new DomainStore();
    expect(requestExamplesForServices(store.getPublic('service'))).toHaveLength(6);
    const roof = store.listContent('service').find((item) => item.id === 'service-3')!;
    store.mutateContent(roof.id, { action: 'hide', version: roof.version });
    const visible = store.getPublic('service');
    expect(requestExamplesForServices(visible).some((item) => item.serviceId === roof.id)).toBe(
      false,
    );
    expect(feedbackForServices(visible).some((item) => item.serviceId === roof.id)).toBe(false);
    expect(requestExamplesForServices([])).toEqual([]);
    expect(feedbackForServices([])).toEqual([]);
  });

  it('uses the current service revision and includes only editable sample description', () => {
    const store = new DomainStore();
    const examples = requestExamplesForServices(store.getPublic('service'));
    const example = examples[0];
    const current = store
      .getPublic('service')
      .map((service) => ({ ...service, revision: service.revision + 4 }));
    const handoff = createScenarioPrefill(example.id, current)!;
    expect(handoff).toEqual({
      serviceId: example.serviceId,
      serviceRevision: current.find((service) => service.id === example.serviceId)!.revision,
      description: example.description,
    });
    expect(handoff).not.toHaveProperty('name');
    expect(handoff).not.toHaveProperty('phone');
    expect(handoff).not.toHaveProperty('location');
    expect(handoff).not.toHaveProperty('timeframe');
    expect(createScenarioPrefill(example.id, [])).toBeUndefined();
    expect(createScenarioPrefill('unknown', current)).toBeUndefined();
  });

  it('returns independent objects and never mutates CMS input', () => {
    const services = new DomainStore().getPublic('service');
    const snapshot = structuredClone(services);
    const first = requestExamplesForServices(services);
    first[0].description = 'modified';
    expect(requestExamplesForServices(services)[0].description).not.toBe('modified');
    const sample = createScenarioPrefill(requestExamplesForServices(services)[0].id, services)!;
    sample.description = 'changed by customer';
    expect(
      createScenarioPrefill(requestExamplesForServices(services)[0].id, services)?.description,
    ).not.toBe(sample.description);
    expect(services).toEqual(snapshot);
  });
});
