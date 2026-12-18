import { describe, expect, it } from 'vitest';
import { readJson, errorResponse } from '../../src/lib/http';

describe('HTTP trust boundary', () => {
  it('allows bounded UTF-8 editorial payloads only with the CMS-specific limit', async () => {
    const body = JSON.stringify({ text: 'ộ'.repeat(20_000) });
    const request = () =>
      new Request('http://localhost', {
        method: 'POST',
        body,
        headers: { 'content-type': 'application/json' },
      });
    await expect(readJson(request())).rejects.toMatchObject({ status: 413 });
    await expect(readJson(request(), 131_072)).resolves.toEqual(JSON.parse(body));
    const tooLarge = new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({ text: 'ộ'.repeat(50_000) }),
      headers: { 'content-type': 'application/json' },
    });
    await expect(readJson(tooLarge, 131_072)).rejects.toMatchObject({ status: 413 });
  });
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
