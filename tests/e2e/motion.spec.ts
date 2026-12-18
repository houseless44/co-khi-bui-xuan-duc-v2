import { testOrigin } from './support/origin';
import { expect, test } from '@playwright/test';

test('motion enhances visible content and header without blocking navigation', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-motion-system', 'ready');
  await expect(page.locator('h1')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 700));
  await expect(page.locator('header').first()).toHaveAttribute('data-scrolled', 'true');
  const card = page.locator('.service-card').first();
  await card.scrollIntoViewIfNeeded();
  await expect(card).toHaveAttribute('data-motion-state', 'complete');
  await page.goto('/services');
  await expect(page.locator('h1')).toBeVisible();
});

test('reduced motion bypasses reveals and hover playback', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-motion-system', 'reduced');
  const clip = page.locator('.illustration-video').first();
  await clip.scrollIntoViewIfNeeded();
  await clip.hover();
  await expect(clip.locator('video')).toHaveCount(0);
  await expect(page.locator('h1')).toBeVisible();
});

test('owner footage requires explicit play and stops the previous video', async ({ page }) => {
  await page.goto('/');
  const clip = page.locator('.illustration-video').first();
  await clip.scrollIntoViewIfNeeded();
  await clip.hover();
  await expect(clip.locator('video')).toHaveCount(0);
  await clip.getByRole('button').click();
  const video = clip.locator('video');
  await expect(video).toHaveCount(1);
  await expect
    .poll(() => video.evaluate((element: HTMLVideoElement) => !element.paused))
    .toBe(true);
  expect(
    await video.evaluate((element: HTMLVideoElement) => element.muted && element.controls),
  ).toBe(true);
  expect(
    await page
      .locator('video')
      .evaluateAll(
        (elements) => elements.filter((element) => !(element as HTMLVideoElement).paused).length,
      ),
  ).toBe(1);
  await page.mouse.move(0, 0);
  await expect
    .poll(() => video.evaluate((element: HTMLVideoElement) => element.paused))
    .toBe(false);
});

test('public content and native FAQ remain readable without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${testOrigin}/services/mai-ton`);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('main')).not.toHaveCSS('opacity', '0');
  const summary = page.locator('details summary').first();
  await summary.click();
  await expect(page.locator('details').first()).toHaveAttribute('open', '');
  await context.close();
});

test('touch video has explicit controls and FAQ supports keyboard', async ({ browser }) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto(`${testOrigin}/`);
  const clip = page.locator('.illustration-video').first();
  await clip.scrollIntoViewIfNeeded();
  await expect(clip.locator('video')).toHaveCount(0);
  await clip.getByRole('button').tap();
  await expect(clip.locator('video')).toHaveAttribute('controls', '');
  await clip.dispatchEvent('pointerleave', { pointerType: 'touch' });
  await expect
    .poll(() => clip.locator('video').evaluate((element: HTMLVideoElement) => !element.paused))
    .toBe(true);
  await page.goto(`${testOrigin}/services/mai-ton`);
  const summary = page.locator('details summary').first();
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('details').first()).toHaveAttribute('open', '');
  await expect(page.locator('.faq-answer').first()).toBeVisible();
  await context.close();
});

test('missing observer preserves content', async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'IntersectionObserver');
  });
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-motion-system', 'unsupported');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('.service-card').first()).not.toHaveCSS('opacity', '0');
});
