import { describe, expect, it, vi } from 'vitest';
import { withRuntimeConnection } from '../../src/lib/postgres-runtime';

function fixture(overrides = {}) {
  const release = vi.fn();
  const query = vi.fn().mockResolvedValue({
    rows: [
      {
        current_role: 'v2_public_runtime',
        session_role: 'v2_public_runtime',
        privileged: false,
        member_of_owner: false,
        ...overrides,
      },
    ],
  });
  const client = { query, release };
  return { client, query, release, pool: { connect: vi.fn().mockResolvedValue(client) } };
}

describe('dedicated PostgreSQL runtime lease, no network', () => {
  it('leases one client, verifies its authority and releases after operation', async () => {
    const f = fixture();
    const operation = vi.fn().mockResolvedValue('receipt');
    expect(
      await withRuntimeConnection(
        f.pool,
        { role: 'v2_public_runtime', ownerRole: 'v2_owner' },
        operation,
      ),
    ).toBe('receipt');
    expect(operation).toHaveBeenCalledWith(f.client);
    expect(f.release).toHaveBeenCalledExactlyOnceWith(false);
  });
  it.each([
    { current_role: 'postgres' },
    { session_role: 'postgres' },
    { privileged: true },
    { member_of_owner: true },
  ])('rejects unsafe or switched authority before business SQL: %j', async (override) => {
    const f = fixture(override);
    const operation = vi.fn();
    await expect(
      withRuntimeConnection(
        f.pool,
        { role: 'v2_public_runtime', ownerRole: 'v2_owner' },
        operation,
      ),
    ).rejects.toMatchObject({ code: 'DATABASE_UNAVAILABLE', status: 503 });
    expect(operation).not.toHaveBeenCalled();
    expect(f.release).toHaveBeenCalledWith(true);
  });
  it('does not retry or expose raw DB failures and discards the client', async () => {
    const f = fixture();
    const operation = vi.fn().mockRejectedValue(new Error('secret connection details'));
    await expect(
      withRuntimeConnection(
        f.pool,
        { role: 'v2_public_runtime', ownerRole: 'v2_owner' },
        operation,
      ),
    ).rejects.toMatchObject({
      code: 'DATABASE_UNAVAILABLE',
      message: 'Kết nối dữ liệu chưa khả dụng.',
    });
    expect(operation).toHaveBeenCalledTimes(1);
    expect(f.release).toHaveBeenCalledWith(true);
  });
  it('does not run a fallback when acquisition fails', async () => {
    const operation = vi.fn();
    await expect(
      withRuntimeConnection(
        { connect: vi.fn().mockRejectedValue(new Error('secret')) },
        { role: 'v2_public_runtime', ownerRole: 'v2_owner' },
        operation,
      ),
    ).rejects.toMatchObject({ code: 'DATABASE_UNAVAILABLE' });
    expect(operation).not.toHaveBeenCalled();
  });
});
