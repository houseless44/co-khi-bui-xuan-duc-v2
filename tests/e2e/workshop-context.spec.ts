import { testOrigin } from './support/origin';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('illustrated introductions remain readable, responsive and accessible', async ({ page }) => {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const path of ['/contact', '/about']) {
      await page.goto(path);
      const intro = page.locator('.page-intro--media');
      await expect(intro.locator('h1')).toHaveCount(1);
      await expect(intro.locator('figcaption strong')).toHaveText(
        path === '/contact'
          ? 'Quan sát vị trí và điều kiện tiếp cận'
          : 'Con người và công đoạn dựng khung',
      );
      expect(
        await intro
          .locator('img')
          .evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0),
      ).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
  }
  for (const path of ['/services', '/projects', '/news']) {
    await page.goto(path);
    await expect(page.locator('.page-intro-media')).toBeVisible();
  }
  await page.goto('/contact');
  await page.getByRole('link', { name: 'Đến biểu mẫu tư vấn', exact: false }).press('Enter');
  await expect(page).toHaveURL(/#consultation-form$/);
  await expect(page.locator('#consultation-form')).toBeInViewport();
});

test('illustration fallback, reduced motion and no-JavaScript preserve content', async ({
  page,
  browser,
}) => {
  const external: string[] = [];
  const video: string[] = [];
  page.on('request', (request) => {
    if (/pexels|unsplash/.test(request.url())) external.push(request.url());
    if (request.url().endsWith('.mp4')) video.push(request.url());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/images/owner/p13.webp', (route) => route.abort());
  await page.goto('/contact');
  await expect(page.locator('.page-intro-media img')).toHaveAttribute(
    'src',
    '/images/workshop.jpg',
  );
  await expect(page.locator('.page-intro-media img')).toHaveAttribute(
    'alt',
    'Ảnh minh họa nghề cơ khí thay thế khi ảnh gốc không tải được',
  );
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('.contact-form')).toBeVisible();
  expect(external).toEqual([]);
  expect(video).toEqual([]);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const staticPage = await context.newPage();
  await staticPage.goto(`${testOrigin}/about`);
  await expect(staticPage.locator('.page-intro-media figcaption')).toBeVisible();
  await expect(staticPage.locator('.workshop-context .context-scene')).toHaveCount(3);
  await expect(staticPage.locator('[aria-labelledby="people-heading"] img')).toHaveCount(3);
  await expect(staticPage.locator('.page-intro h1')).toBeVisible();
  await context.close();
});
