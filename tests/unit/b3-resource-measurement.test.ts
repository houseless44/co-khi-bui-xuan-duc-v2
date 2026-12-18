import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import { normalizeImage } from '../../src/lib/media';

const { mockEnvironment, summarize, validateOptions, MAX_IMAGE_BYTES, padPng } = createRequire(
  import.meta.url,
)('../../scripts/measure-b3-resources.mjs');

describe('bounded local resource measurement', () => {
  it('does not inherit secrets, Node injection or live runtime settings', () => {
    const env = mockEnvironment({
      PATH: 'tools',
      NODE_OPTIONS: '--require secret',
      APP_MODE: 'supabase',
      SUPABASE_URL: 'secret',
      HOME: 'private',
    });
    expect(env.APP_MODE).toBe('mock');
    expect(env.PATH).toBe('tools');
    expect(env).not.toHaveProperty('NODE_OPTIONS');
    expect(env).not.toHaveProperty('SUPABASE_URL');
    expect(env).not.toHaveProperty('HOME');
  });
  it('bounds duration and concurrency and rejects arbitrary targets', () => {
    expect(validateOptions([])).toEqual({ requests: 24, concurrency: 2 });
    for (const args of [
      ['--url=https://example.com'],
      ['--requests=0'],
      ['--requests=101'],
      ['--concurrency=9'],
      ['--requests=NaN'],
    ])
      expect(() => validateOptions(args)).toThrow();
    expect(MAX_IMAGE_BYTES).toBe(2 * 1024 * 1024);
  });
  it('uses nearest rank latency percentiles and never invents empty samples', () => {
    expect(summarize([4, 1, 3, 2])).toEqual({ count: 4, p50Ms: 2, p95Ms: 4, maxMs: 4 });
    expect(summarize([])).toEqual({ count: 0, p50Ms: null, p95Ms: null, maxMs: null });
  });
  it('processes a valid exact 2 MiB PNG at the 20MP boundary', async () => {
    const png = await sharp({
      create: { width: 5000, height: 4000, channels: 3, background: '#806040' },
    })
      .png()
      .toBuffer();
    const input = padPng(png);
    expect(input.length).toBe(MAX_IMAGE_BYTES);
    const output = await normalizeImage(input, 'image/png');
    expect(await sharp(output.bytes).metadata()).toMatchObject({
      format: 'webp',
      width: 1800,
      height: 1440,
    });
  });
});
