import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  applyRehearsalMigration,
  containRehearsal,
  type RehearsalManifest,
} from '../../src/lib/migration-rehearsal';
import type { TransactionClient } from '../../src/lib/postgres-transactions';

describe('offline migration rehearsal with injected disposable PostgreSQL', () => {
  let db: PGlite;
  let client: TransactionClient;
  const make = (
    version: string,
    sql: string,
    predecessor: RehearsalManifest['predecessor'] = null,
  ): RehearsalManifest => ({
    version,
    predecessor,
    statements: sql
      .split(';')
      .map((value) => value.trim())
      .filter(Boolean),
    checksum: createHash('sha256')
      .update(
        JSON.stringify(
          sql
            .split(';')
            .map((value) => value.trim())
            .filter(Boolean),
        ),
      )
      .digest('hex'),
  });
  const first = () =>
    make('0001', 'CREATE TABLE v2.example (id integer PRIMARY KEY, value text NOT NULL);');
  beforeEach(async () => {
    db = new PGlite();
    await db.exec(
      "CREATE TABLE public.v1_sentinel (value text); INSERT INTO public.v1_sentinel VALUES ('unchanged');",
    );
    client = { query: (sql, values) => db.query(sql, values ? [...values] : undefined) };
  });
  afterEach(async () => {
    await db?.close();
  });

  it('applies once, exact replays without reexecuting SQL, and preserves V1', async () => {
    expect(await applyRehearsalMigration(client, first())).toEqual({
      version: '0001',
      applied: true,
    });
    await db.exec("INSERT INTO v2.example VALUES (1,'retained');");
    expect(await applyRehearsalMigration(client, first())).toEqual({
      version: '0001',
      applied: false,
    });
    expect((await db.query('SELECT value FROM v2.example')).rows).toEqual([{ value: 'retained' }]);
    expect((await db.query('SELECT value FROM public.v1_sentinel')).rows).toEqual([
      { value: 'unchanged' },
    ]);
  });

  it('rejects checksum drift and a missing or wrong expected predecessor', async () => {
    await expect(
      applyRehearsalMigration(client, { ...first(), statements: ['SELECT 1'] }),
    ).rejects.toMatchObject({ code: 'MIGRATION_CHECKSUM' });
    await applyRehearsalMigration(client, first());
    await expect(applyRehearsalMigration(client, make('0001', 'SELECT 1'))).rejects.toMatchObject({
      code: 'MIGRATION_DRIFT',
    });
    await expect(applyRehearsalMigration(client, make('0002', 'SELECT 1'))).rejects.toMatchObject({
      code: 'MIGRATION_PREDECESSOR',
    });
    await expect(
      applyRehearsalMigration(
        client,
        make('0002', 'SELECT 1', { version: '0001', checksum: '0'.repeat(64) }),
      ),
    ).rejects.toMatchObject({ code: 'MIGRATION_PREDECESSOR' });
    const second = make('0002', 'ALTER TABLE v2.example ADD COLUMN note text;', {
      version: '0001',
      checksum: first().checksum,
    });
    expect(await applyRehearsalMigration(client, second)).toEqual({
      version: '0002',
      applied: true,
    });
    expect(await applyRehearsalMigration(client, first())).toEqual({
      version: '0001',
      applied: false,
    });
  });

  it('halts on an unknown existing V2 schema without taking it over', async () => {
    await db.exec('CREATE SCHEMA v2; CREATE TABLE v2.preexisting (id integer);');
    await expect(applyRehearsalMigration(client, first())).rejects.toMatchObject({
      code: 'MIGRATION_COLLISION',
    });
    expect((await db.query("SELECT to_regclass('v2.preexisting')::text AS name")).rows).toEqual([
      { name: 'v2.preexisting' },
    ]);
    expect(
      (await db.query("SELECT to_regclass('v2.rehearsal_migrations')::text AS name")).rows,
    ).toEqual([{ name: null }]);
  });

  it('rolls back bootstrap, DDL and ledger together on SQL failure', async () => {
    await expect(
      applyRehearsalMigration(
        client,
        make('0001', 'CREATE TABLE v2.example (id integer); SELECT missing FROM v2.example;'),
      ),
    ).rejects.toThrow();
    expect((await db.query("SELECT 1 FROM pg_namespace WHERE nspname='v2'")).rows).toEqual([]);
    await applyRehearsalMigration(client, first());
    const broken = make(
      '0002',
      'ALTER TABLE v2.example ADD COLUMN transient text; SELECT missing FROM v2.example;',
      { version: '0001', checksum: first().checksum },
    );
    await expect(applyRehearsalMigration(client, broken)).rejects.toThrow();
    expect(
      (
        await db.query(
          "SELECT column_name FROM information_schema.columns WHERE table_schema='v2' AND column_name='transient'",
        )
      ).rows,
    ).toEqual([]);
    expect((await db.query('SELECT version FROM v2.rehearsal_migrations')).rows).toEqual([
      { version: '0001' },
    ]);
  });

  it('rejects explicit transaction control and malformed manifests before executing them', async () => {
    await expect(
      applyRehearsalMigration(
        client,
        make('0001', 'COMMIT; CREATE TABLE public.bad (id integer);'),
      ),
    ).rejects.toMatchObject({ code: 'MIGRATION_SQL_BOUNDARY' });
    await expect(
      applyRehearsalMigration(client, { ...first(), version: '../bad' }),
    ).rejects.toMatchObject({ code: 'MIGRATION_MANIFEST' });
    expect((await db.query("SELECT 1 FROM pg_namespace WHERE nspname='v2'")).rows).toEqual([]);
  });

  it('contains known V2 runtime access without deleting rows, ledger or touching V1', async () => {
    await applyRehearsalMigration(client, first());
    await db.exec(
      "CREATE ROLE v2_rehearsal_reader; GRANT USAGE ON SCHEMA v2 TO v2_rehearsal_reader; GRANT SELECT ON v2.example TO v2_rehearsal_reader; INSERT INTO v2.example VALUES (1,'kept'); UPDATE v2.rehearsal_control SET enabled=true;",
    );
    await containRehearsal(client, ['v2_rehearsal_reader']);
    expect((await db.query('SELECT enabled FROM v2.rehearsal_control')).rows).toEqual([
      { enabled: false },
    ]);
    expect((await db.query('SELECT value FROM v2.example')).rows).toEqual([{ value: 'kept' }]);
    expect((await db.query('SELECT version FROM v2.rehearsal_migrations')).rows).toHaveLength(1);
    expect((await db.query('SELECT value FROM public.v1_sentinel')).rows).toEqual([
      { value: 'unchanged' },
    ]);
    await db.exec('SET ROLE v2_rehearsal_reader');
    try {
      await expect(db.query('SELECT * FROM v2.example')).rejects.toMatchObject({ code: '42501' });
    } finally {
      await db.exec('RESET ROLE');
    }
    await expect(containRehearsal(client, ['contact_writer'])).rejects.toMatchObject({
      code: 'MIGRATION_MANIFEST',
    });
  });
});
