import { DatabaseSync } from 'node:sqlite';
import { existsSync, openSync, closeSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

export const aiPricing = {
  model: 'gpt-5.4-mini-2026-03-17',
  inputUsdPerMillion: 0.75,
  outputUsdPerMillion: 4.5,
  contextTokens: 400_000,
  maxOutputTokens: 768,
  ceilingMicroUsd: 4_000_000,
  verified: '2026-12-16',
} as const;
export const maximumAiCharge = Math.ceil(
  aiPricing.contextTokens * aiPricing.inputUsdPerMillion +
    aiPricing.maxOutputTokens * aiPricing.outputUsdPerMillion,
);
const profile = JSON.stringify(aiPricing);

/** Explicit one-time setup only; runtime never recreates a missing ledger. */
export function initializeAiBudget(path: string) {
  closeSync(openSync(path, 'wx', 0o600));
  const db = new DatabaseSync(path);
  try {
    db.exec(`PRAGMA journal_mode=WAL;
      CREATE TABLE account(id INTEGER PRIMARY KEY CHECK(id=1),profile TEXT NOT NULL,
        spent INTEGER NOT NULL DEFAULT 0 CHECK(spent>=0),reserved INTEGER NOT NULL DEFAULT 0 CHECK(reserved>=0),
        CHECK(spent+reserved<=4000000));
      CREATE TABLE attempts(id TEXT PRIMARY KEY,amount INTEGER NOT NULL CHECK(amount>0),
        state TEXT NOT NULL CHECK(state IN ('reserved','dispatched','uncertain','settled')),
        actual INTEGER,evidence TEXT,created INTEGER NOT NULL);
      CREATE INDEX attempts_created ON attempts(created);`);
    db.prepare('INSERT INTO account(id,profile) VALUES(1,?)').run(profile);
  } finally {
    db.close();
  }
}

/** SQLite transactions serialize reservations across local workers and restarts.
 * Only amounts/attempt IDs are persisted, never messages or provider credentials. */
export class SqliteAiBudget {
  private db: DatabaseSync;
  constructor(path: string) {
    if (!existsSync(path)) throw new Error('AI_BUDGET_NOT_INITIALIZED');
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA busy_timeout=1500');
    const row = this.db.prepare('SELECT profile FROM account WHERE id=1').get();
    if (row?.profile !== profile) {
      this.db.close();
      throw new Error('AI_PRICE_PROFILE_CHANGED');
    }
  }
  private transaction<T>(operation: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = operation();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  reserve(amount: number) {
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('INVALID_AI_RESERVATION');
    return this.transaction(() => {
      const count = this.db
        .prepare('SELECT count(*) AS n FROM attempts WHERE created>=?')
        .get(Date.now() - 60_000);
      const active = this.db
        .prepare("SELECT count(*) AS n FROM attempts WHERE state IN ('reserved','dispatched')")
        .get();
      if (Number(count?.n) >= 10 || Number(active?.n) >= 2) throw new Error('AI_RATE_LIMITED');
      const changed = this.db
        .prepare('UPDATE account SET reserved=reserved+? WHERE id=1 AND spent+reserved+?<=4000000')
        .run(amount, amount);
      if (changed.changes !== 1) throw new Error('AI_BUDGET_EXHAUSTED');
      const id = randomUUID();
      this.db
        .prepare("INSERT INTO attempts(id,amount,state,created) VALUES(?,?,'reserved',?)")
        .run(id, amount, Date.now());
      return id;
    });
  }
  dispatched(id: string) {
    if (
      this.db
        .prepare("UPDATE attempts SET state='dispatched' WHERE id=? AND state='reserved'")
        .run(id).changes !== 1
    )
      throw new Error('AI_ATTEMPT_STATE');
  }
  uncertain(id: string) {
    this.db
      .prepare("UPDATE attempts SET state='uncertain' WHERE id=? AND state='dispatched'")
      .run(id);
  }
  settle(id: string, actual: number, evidence: string) {
    if (!Number.isSafeInteger(actual) || actual < 0 || !evidence || evidence.length > 1000)
      throw new Error('INVALID_AI_COST');
    this.transaction(() => {
      const attempt = this.db
        .prepare("SELECT amount FROM attempts WHERE id=? AND state='dispatched'")
        .get(id);
      if (!attempt || actual > Number(attempt.amount)) throw new Error('AI_UNVERIFIED_COST');
      this.db
        .prepare('UPDATE account SET spent=spent+?,reserved=reserved-? WHERE id=1')
        .run(actual, Number(attempt.amount));
      this.db
        .prepare("UPDATE attempts SET actual=?,evidence=?,state='settled' WHERE id=?")
        .run(actual, evidence, id);
    });
  }
  summary() {
    const row = this.db.prepare('SELECT spent,reserved FROM account WHERE id=1').get();
    return { spent: Number(row?.spent), reserved: Number(row?.reserved) };
  }
  close() {
    this.db.close();
  }
}
