import { randomUUID } from 'node:crypto';

const micros = (amount: number) => {
  if (!Number.isFinite(amount) || amount < 0) throw new Error('Invalid cost');
  return Math.ceil(amount * 1_000_000);
};

/** Single-process reference ledger. Not a billing guarantee or an enabled AI adapter. */
export class LocalBudgetLedger {
  private reservations = new Map<string, number>();
  private spent = 0;
  private readonly limit: number;
  constructor(limit: number) {
    this.limit = micros(limit);
  }
  reserve(maximum: number) {
    const cost = micros(maximum);
    if (cost <= 0 || cost + this.spent + this.reserved() > this.limit)
      throw new Error('Budget unavailable');
    const id = randomUUID();
    this.reservations.set(id, cost);
    return id;
  }
  uncertain(id: string) {
    if (!this.reservations.has(id)) throw new Error('Unknown reservation');
  }
  settle(id: string, actual: number) {
    const reserved = this.reservations.get(id);
    const cost = micros(actual);
    if (reserved === undefined || cost > reserved) throw new Error('Unverifiable settlement');
    this.spent += cost;
    this.reservations.delete(id);
  }
  summary() {
    return { spent: this.spent / 1_000_000, reserved: this.reserved() / 1_000_000 };
  }
  private reserved() {
    return [...this.reservations.values()].reduce((total, value) => total + value, 0);
  }
}
