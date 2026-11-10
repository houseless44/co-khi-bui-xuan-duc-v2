import { describe, expect, it } from 'vitest';
import { readJson, errorResponse } from '../../src/lib/http';

describe('HTTP trust boundary', () => {
  it('rejects unexpected content types, malformed JSON and oversized streamed bodies', async () => {
    await expect(
      readJson(new Request('http://localhost', { method: 'POST', body: '{}' })),
    ).rejects.toMatchObject({ status: 415 });
    await expect(
      readJson(
        new Request('http://localhost', {
          method: 'POST',
          body: '{',
          headers: { 'content-type': 'application/json' },
        }),
      ),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      readJson(
        new Request('http://localhost', {
          method: 'POST',
          body: 'x'.repeat(50000),
          headers: { 'content-type': 'application/json' },
        }),
      ),
    ).rejects.toMatchObject({ status: 413 });
  });
  it('does not disclose unexpected exception details', async () => {
    const response = errorResponse(new Error('credential=DO-NOT-DISCLOSE'));
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('DO-NOT-DISCLOSE');
    expect(response.headers.get('cache-control')).toContain('no-store');
    const shaped = errorResponse(
      Object.assign(new Error('credential=DO-NOT-DISCLOSE'), {
        status: 500,
        code: 'PROVIDER_ERROR',
      }),
    );
    expect(await shaped.text()).not.toContain('DO-NOT-DISCLOSE');
  });
});
