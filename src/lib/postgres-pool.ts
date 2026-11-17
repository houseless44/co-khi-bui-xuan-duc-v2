import 'server-only';
import { Pool } from 'pg';
import { AppError } from './errors';
import { prepareRuntimePoolConfig } from './postgres-pool-config';
import type { RuntimePool } from './postgres-runtime';

const unavailable = () =>
  new AppError('DATABASE_UNAVAILABLE', 503, 'Kết nối dữ liệu chưa khả dụng.');

/** Constructs a lazy, dedicated server pool; never reads env or connects on import.
 * Caller owns lifecycle and must use withRuntimeConnection's actual-role guard.
 * Only a fixed event code may cross the idle-error telemetry boundary.
 */
export function createRuntimePool(
  input: Parameters<typeof prepareRuntimePoolConfig>[0],
  onFailure?: (event: 'DATABASE_IDLE_FAILURE') => void,
): { pool: RuntimePool; close: () => Promise<void> } {
  const driver = new Pool(prepareRuntimePoolConfig(input));
  driver.on('error', () => {
    try {
      onFailure?.('DATABASE_IDLE_FAILURE');
    } catch {
      /* Telemetry cannot crash the idle pool. */
    }
  });
  return {
    pool: {
      async connect() {
        try {
          const client = await driver.connect();
          return {
            query: async <Row extends Record<string, unknown>>(
              sql: string,
              values?: readonly unknown[],
            ) => {
              const result = await client.query<Row>(sql, values ? [...values] : undefined);
              return { rows: result.rows };
            },
            release: (destroy: boolean) => client.release(destroy),
          };
        } catch {
          throw unavailable();
        }
      },
    },
    async close() {
      try {
        await driver.end();
      } catch {
        throw unavailable();
      }
    },
  };
}
