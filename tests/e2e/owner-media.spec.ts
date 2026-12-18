import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('owner library shows work media, keeps private files out and defers all MP4 requests', async ({
  page,
}) => {
  const clips: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('.mp4')) clips.push(request.url());
  });
  await page.goto('/projects');
  const library = page.locator('#owner-media');
  await expect(library.locator('.owner-photo-grid figure')).toHaveCount(0);
  await expect(library.locator('.illustration-video')).toHaveCount(6);
  await expect(library.locator('video')).toHaveCount(0);
  for (const id of ['p1', 'p4', 'p15', 'p16', 'p17', 'p19'])
    await expect(page.locator(`img[src="/images/owner/${id}.webp"]`)).toHaveCount(0);
  await library.locator('.illustration-video').first().hover();
  await expect(library.locator('video')).toHaveCount(0);
  expect(clips).toEqual([]);
  const first = library.locator('.illustration-video').first();
  await first.getByRole('button').click();
  await expect
    .poll(() =>
      first.locator('video').evaluate((v: HTMLVideoElement) => !v.paused && v.videoWidth > 0),
    )
    .toBe(true);
  await expect(first.locator('video')).toHaveAttribute('preload', 'none');
  await expect(first.locator('video')).toHaveAttribute('poster', /owner\/v1-poster/);
  const second = library.locator('.illustration-video').nth(1);
  await second.getByRole('button').click();
  await expect
    .poll(() =>
      second.locator('video').evaluate((v: HTMLVideoElement) => !v.paused && v.videoWidth > 0),
    )
    .toBe(true);
  await expect
    .poll(() => first.locator('video').evaluate((v: HTMLVideoElement) => v.paused))
    .toBe(true);
  for (let index = 2; index < 6; index++) {
    const clip = library.locator('.illustration-video').nth(index);
    await clip.getByRole('button').click();
    await expect
      .poll(() =>
        clip.locator('video').evaluate((v: HTMLVideoElement) => !v.paused && v.videoWidth > 0),
      )
      .toBe(true);
  }
});

test('homepage retains a poster without automatically fetching video', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const services = (await (await page.request.get('/api/public/services')).json()).data;
  const clips: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('.mp4')) clips.push(request.url());
  });
  await page.goto('/');
  const serviceImages = page.locator('#services .service-card .card-image img');
  await expect(serviceImages).toHaveCount(services.length);
  for (const service of services) {
    const card = page.locator('#services .service-card').filter({ hasText: service.title });
    const source = await card.locator('.card-slideshow img').getAttribute('src');
    expect(new URL(source!, page.url()).pathname).toBe(new URL(service.image, page.url()).pathname);
  }
  for (const image of await serviceImages.all()) {
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
      .toBe(true);
  }
  await expect(page.locator('#work-intake .work-mark')).toHaveCount(3);
  await expect(page.locator('#inspiration .project-card .work-mark')).toHaveCount(3);
  await expect(page.locator('#work-process .work-mark')).toHaveCount(4);
  const poster = new URL((await page.locator('.hero-media img').getAttribute('src'))!, page.url());
  expect(poster.origin).toBe(new URL(page.url()).origin);
  expect(poster.pathname).toBe('/images/workshop-video-poster.jpg');
  await expect(page.locator('.hero-media video')).not.toHaveAttribute('src', /.+/);
  await page.getByRole('button', { name: 'Phát video nền' }).focus();
  expect(clips).toEqual([]);
  await page.getByRole('button', { name: 'Phát video nền' }).press('Enter');
  await expect(page.locator('.hero-media video')).toHaveAttribute('src', '/video/workshop.mp4');
  await expect
    .poll(() =>
      page
        .locator('.hero-media video')
        .evaluate((v: HTMLVideoElement) => !v.paused && v.videoWidth > 0),
    )
    .toBe(true);
});

test('owner library fits mobile and desktop, has working photos and accessible controls', async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/projects');
    const library = page.locator('#owner-media');
    const first = library.locator('img').first();
    await first.scrollIntoViewIfNeeded();
    expect(
      await first.evaluate(async (img: HTMLImageElement) => {
        await img.decode();
        return img.naturalWidth > 0;
      }),
    ).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect((await new AxeBuilder({ page }).include('#owner-media').analyze()).violations).toEqual(
      [],
    );
    await page.screenshot({ path: `.artifacts/owner-media-review/library-${width}.png` });
  }
});
