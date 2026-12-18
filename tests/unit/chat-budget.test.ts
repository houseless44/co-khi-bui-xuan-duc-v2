import { describe, expect, it } from 'vitest';
import { LocalBudgetLedger } from '../../src/lib/budget';
import { advise } from '../../src/lib/chat';
import { initialContent } from '../../src/lib/fixtures';

describe('budget reservation contract (local only)', () => {
  it('cannot reserve past the internal cap and holds uncertain charges', () => {
    const ledger = new LocalBudgetLedger(4);
    const request = ledger.reserve(3.5);
    expect(() => ledger.reserve(0.6)).toThrow();
    ledger.uncertain(request);
    expect(ledger.summary().reserved).toBe(3.5);
    expect(() => ledger.reserve(0.6)).toThrow();
  });
  it('settles once and does not accept negative or nonfinite costs', () => {
    const ledger = new LocalBudgetLedger(4);
    const request = ledger.reserve(1);
    ledger.settle(request, 0.2);
    expect(ledger.summary().spent).toBe(0.2);
    expect(() => ledger.settle(request, 0.2)).toThrow();
    expect(() => ledger.reserve(-1)).toThrow();
    expect(() => ledger.reserve(Number.NaN)).toThrow();
  });
});

describe('grounded local chatbot', () => {
  const services = initialContent()
    .filter((record) => record.kind === 'service')
    .map((record) => record.published!);
  it('recognizes roof leakage, asks for missing details, does not make commitments', () => {
    const reply = advise(
      [{ role: 'user', content: 'Nhà tôi bị dột mái tôn, tôi muốn sửa lại.' }],
      services,
    );
    expect(reply.serviceId).toBe('service-3');
    expect(reply.answer).toMatch(/khu vực|tình trạng|thời gian/);
    expect(reply.answer).not.toMatch(/\d+\s*(đồng|ngày)|bảo hành \d/);
    expect(reply.mode).toBe('mock');
  });
  it('uses no hidden service and falls back for unknown topics', () => {
    expect(
      advise([{ role: 'user', content: 'sửa mái tôn' }], []).handoff?.serviceId,
    ).toBeUndefined();
    expect(advise([{ role: 'user', content: 'bán bitcoin' }], services).answer).toMatch(
      /phạm vi|liên hệ/,
    );
  });
  it('retains supplied details without persisting a transcript or inventing missing values', () => {
    const reply = advise(
      [{ role: 'user', content: 'Sửa mái tôn tại Cẩm Lệ vào cuối tuần' }],
      services,
    );
    expect(reply.handoff?.description).toContain('Sửa mái tôn');
    expect(reply.handoff?.location).not.toBe('Hải Châu');
    expect(reply.handoff?.serviceRevision).toBe(1);
  });
  it('does not confuse khảo sát with hàn sắt or recommend explicitly declined services', () => {
    expect(
      advise([{ role: 'user', content: 'Tôi cần khảo sát nhà' }], services).serviceId,
    ).toBeUndefined();
    expect(
      advise([{ role: 'user', content: 'Tôi không cần hàn nhôm, tôi muốn hàn sắt' }], services)
        .serviceId,
    ).toBe('service-2');
  });
  it('uses current published content when administrators change the service slug', () => {
    const renamed = services.map((service) => ({ ...service, slug: `${service.slug}-moi` }));
    expect(advise([{ role: 'user', content: 'Sửa mái tôn bị dột' }], renamed).serviceId).toBe(
      'service-3',
    );
  });
});
