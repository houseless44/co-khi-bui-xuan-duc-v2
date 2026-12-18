import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { initializeAiBudget, SqliteAiBudget } from '../../src/lib/ai-durable-budget';

const directories: string[] = [];
const path = () => {
  const dir = mkdtempSync(resolve('.artifacts/ai-budget-test-'));
  directories.push(dir);
  return resolve(dir, 'budget.sqlite');
};
afterEach(() => {
  for (const dir of directories.splice(0)) {
    if (!resolve(dir).startsWith(resolve('.artifacts') + sep))
      throw new Error('Unsafe test cleanup');
    rmSync(dir, { recursive: true, force: true });
  }
});
describe('durable local AI spending cap', () => {
  it('never creates or silently resets a missing budget at runtime', () => {
    const file = path();
    expect(() => new SqliteAiBudget(file)).toThrow();
    expect(existsSync(file)).toBe(false);
    initializeAiBudget(file);
    expect(() => initializeAiBudget(file)).toThrow();
  });
  it('keeps unknown charges reserved across connections and restart', () => {
    const file = path();
    initializeAiBudget(file);
    const first = new SqliteAiBudget(file);
    const id = first.reserve(3_500_000);
    first.dispatched(id);
    first.uncertain(id);
    first.close();
    const second = new SqliteAiBudget(file);
    expect(() => second.reserve(600_000)).toThrow();
    expect(second.summary().reserved).toBe(3_500_000);
    second.close();
  });
  it('settles once and never frees more than a reservation', () => {
    const file = path();
    initializeAiBudget(file);
    const budget = new SqliteAiBudget(file);
    const id = budget.reserve(300_000);
    budget.dispatched(id);
    expect(() => budget.settle(id, 300_001, 'synthetic usage')).toThrow();
    budget.settle(id, 1000, 'synthetic usage');
    expect(budget.summary()).toMatchObject({ spent: 1000, reserved: 0 });
    expect(() => budget.settle(id, 1000, 'synthetic usage')).toThrow();
    budget.close();
  });
});
