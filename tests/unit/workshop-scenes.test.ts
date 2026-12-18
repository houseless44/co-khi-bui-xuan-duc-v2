import { describe, expect, it } from 'vitest';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { workshopScenes } from '../../src/lib/workshop-scenes';

describe('licensed workshop context assets', () => {
  it('ships four bounded local WebP illustrations with provenance and no misleading aerial facility', async () => {
    const sources = await readFile(resolve('public/media-sources.md'), 'utf8');
    let bytes = 0;
    for (const scene of Object.values(workshopScenes)) {
      expect(scene.src).toMatch(/^\/images\/context-[a-z]+\.webp$/);
      const file = resolve('public', scene.src.slice(1));
      const size = (await stat(file)).size;
      bytes += size;
      expect(size).toBeLessThan(100_000);
      expect((await sharp(file).metadata()).width).toBe(1200);
      expect(sources).toContain(scene.src.slice(1));
    }
    expect(Object.keys(workshopScenes)).toHaveLength(4);
    expect(bytes).toBeLessThan(300_000);
    expect(Object.values(workshopScenes).some((scene) => scene.src.includes('exterior'))).toBe(
      false,
    );
  });
});
