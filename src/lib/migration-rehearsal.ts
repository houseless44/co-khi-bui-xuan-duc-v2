import { createHash } from 'node:crypto';
import { z } from 'zod';
import { DomainError } from './domain';
import type { TransactionClient } from './postgres-transactions';

export interface RehearsalManifest {
  version: string;
  checksum: string;
  predecessor: { version: string; checksum: string } | null;
  statements: string[];
}

const identity = z
  .object({ version: z.string().regex(/^\d{4}$/), checksum: z.string().regex(/^[a-f0-9]{64}$/) })
  .strict();
const manifestSchema = identity
  .extend({
    predecessor: identity.nullable(),
    statements: z.array(z.string().trim().min(1).max(65536)).min(1).max(64),
  })
  .strict();
const marker = 'v2-offline-rehearsal-v1';

function fail(code: string): never {
  throw new DomainError(code, 409, 'Migration rehearsal requires operator review.');
}

async function transaction<T>(client: TransactionClient, work: () => Promise<T>): Promise<T> {
  await client.query('BEGIN');
  try {
    await client.query('SET LOCAL search_path = pg_catalog');
    await client.query("SET LOCAL statement_timeout = '5s'");
    await client.query("SET LOCAL lock_timeout = '2s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '5s'");
    const result = await work();
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      throw new AggregateError(
        [error, rollbackError],
        'Rehearsal outcome requires reconciliation.',
      );
    }
    throw error;
  }
}

async function ownedSchema(client: TransactionClient): Promise<boolean> {
  const row = (
    await client.query(`SELECT obj_description(oid,'pg_namespace') AS marker
    FROM pg_namespace WHERE nspname='v2'`)
  ).rows[0];
  if (row && row.marker !== marker) fail('MIGRATION_COLLISION');
  return Boolean(row);
}

/** Offline model only. Caller owns the disposable target and exclusively leased client.
 * Statements are trusted, separately reviewed artifacts, never HTTP/user input.
 * This is not a SQL sandbox, a live target attestation or an approved migration runner.
 */
export async function applyRehearsalMigration(
  client: TransactionClient,
  manifest: RehearsalManifest,
): Promise<{ version: string; applied: boolean }> {
  const parsed = manifestSchema.safeParse(manifest);
  if (!parsed.success) fail('MIGRATION_MANIFEST');
  const value = parsed.data;
  const checksum = createHash('sha256').update(JSON.stringify(value.statements)).digest('hex');
  if (checksum !== value.checksum) fail('MIGRATION_CHECKSUM');
  // Defense against accidental transaction fragments, not a parser for hostile SQL.
  if (
    value.statements.some((sql) =>
      /(?:^|;)\s*(?:BEGIN|START\s+TRANSACTION|COMMIT|END|ROLLBACK|ABORT|SAVEPOINT|RELEASE|PREPARE\s+TRANSACTION)\b/i.test(
        sql,
      ),
    )
  ) {
    fail('MIGRATION_SQL_BOUNDARY');
  }
  return transaction(client, async () => {
    if (!(await ownedSchema(client))) {
      if (value.predecessor !== null) fail('MIGRATION_PREDECESSOR');
      await client.query('CREATE SCHEMA v2');
      await client.query(`COMMENT ON SCHEMA v2 IS '${marker}'`);
      await client.query('REVOKE ALL ON SCHEMA v2 FROM PUBLIC');
      await client.query(`CREATE TABLE v2.rehearsal_migrations (
        version text PRIMARY KEY CHECK (version ~ '^[0-9]{4}$'),
        checksum text NOT NULL CHECK (checksum ~ '^[a-f0-9]{64}$'),
        predecessor_version text, predecessor_checksum text,
        applied_at timestamptz NOT NULL DEFAULT clock_timestamp())`);
      await client.query(`CREATE TABLE v2.rehearsal_control (
        singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
        enabled boolean NOT NULL DEFAULT false,
        containment_generation bigint NOT NULL DEFAULT 0)`);
      await client.query('INSERT INTO v2.rehearsal_control DEFAULT VALUES');
    }
    await client.query('LOCK TABLE v2.rehearsal_migrations IN EXCLUSIVE MODE');
    const rows = (
      await client.query(
        'SELECT version,checksum,predecessor_version,predecessor_checksum FROM v2.rehearsal_migrations ORDER BY version',
      )
    ).rows;
    const existing = rows.find((row) => row.version === value.version);
    if (existing) {
      if (
        existing.checksum !== checksum ||
        existing.predecessor_version !== (value.predecessor?.version ?? null) ||
        existing.predecessor_checksum !== (value.predecessor?.checksum ?? null)
      )
        fail('MIGRATION_DRIFT');
      return { version: value.version, applied: false };
    }
    const last = rows.at(-1);
    if (
      last
        ? !value.predecessor ||
          last.version !== value.predecessor.version ||
          last.checksum !== value.predecessor.checksum ||
          value.version <= String(last.version)
        : value.predecessor !== null
    ) {
      fail('MIGRATION_PREDECESSOR');
    }
    for (const sql of value.statements) await client.query(sql);
    await client.query(
      `INSERT INTO v2.rehearsal_migrations
      (version,checksum,predecessor_version,predecessor_checksum) VALUES ($1,$2,$3,$4)`,
      [
        value.version,
        checksum,
        value.predecessor?.version ?? null,
        value.predecessor?.checksum ?? null,
      ],
    );
    return { version: value.version, applied: true };
  });
}

/** Disable/revoke only. Caller supplies reviewed V2-only role names, never shared roles.
 * The control flag is a model, not an app runtime switch; no resources are deleted.
 */
export async function containRehearsal(
  client: TransactionClient,
  runtimeRoles: readonly string[],
): Promise<void> {
  const parsed = z
    .array(z.string().regex(/^v2_[a-z0-9_]{1,50}$/))
    .max(8)
    .safeParse(runtimeRoles);
  if (!parsed.success) fail('MIGRATION_MANIFEST');
  await transaction(client, async () => {
    if (!(await ownedSchema(client))) fail('MIGRATION_COLLISION');
    await client.query('LOCK TABLE v2.rehearsal_migrations IN EXCLUSIVE MODE');
    await client.query(
      'UPDATE v2.rehearsal_control SET enabled=false,containment_generation=containment_generation+1',
    );
    await client.query('REVOKE ALL ON SCHEMA v2 FROM PUBLIC');
    for (const role of new Set(parsed.data)) {
      // Identifier is constrained to lowercase ASCII role names before quoting.
      await client.query(`REVOKE ALL ON SCHEMA v2 FROM "${role}"`);
      await client.query(`REVOKE ALL ON ALL FUNCTIONS IN SCHEMA v2 FROM "${role}"`);
    }
  });
}
