import { afterEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
vi.mock('../../src/lib/runtime-readiness', () => ({ assertHostedConfigurationReady: vi.fn() }));
import { assertHostedConfigurationReady } from '../../src/lib/runtime-readiness';
import { GET } from '../../src/app/api/health/ready/route';
afterEach(() => vi.resetAllMocks());
it('reports configuration-only readiness with no caching', async () => {
  const response = GET();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'ready', scope: 'configuration' });
  expect(response.headers.get('cache-control')).toContain('no-store');
});
it('returns sanitized 503 when configuration is unavailable', async () => {
  vi.mocked(assertHostedConfigurationReady).mockImplementation(() => {
    throw new Error('secret');
  });
  const response = GET();
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain('secret');
});
