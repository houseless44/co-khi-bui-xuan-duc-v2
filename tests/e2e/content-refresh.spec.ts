import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('published service pages contain editable CMS detail and practical FAQs', async ({ page }) => {
  for (const slug of ['han-nhom', 'han-sat', 'mai-ton', 'tran-la-phong', 'cua-cong-hang-rao']) {
    await page.goto(`/services/${slug}`);
    expect(await page.locator('.faq-item').count()).toBeGreaterThanOrEqual(4);
    expect(
      await page.locator('article').first().locator('.service-detail-section').count(),
    ).toBeGreaterThanOrEqual(5);
    expect((await page.locator('article').first().innerText()).length).toBeGreaterThan(1500);
    await page.locator('.faq-item summary').first().click();
    await expect(page.locator('.faq-answer').first()).toBeVisible();
  }
});

for (const width of [320, 1440]) {
  test(`confirmed contact channels and readable typography at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 950 });
    for (const route of [
      '/',
      '/services',
      '/services/mai-ton',
      '/projects',
      '/about',
      '/contact',
    ]) {
      await page.goto(route);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const paragraphSizes = await page
        .locator('main p')
        .evaluateAll((nodes) =>
          nodes
            .filter((node) => node.textContent?.trim())
            .map((node) => Number.parseFloat(getComputedStyle(node).fontSize)),
        );
      // Owner revision 10/11: desktop ~90% of 18px, mobile remains >=16px.
      expect(Math.min(...paragraphSizes)).toBeGreaterThanOrEqual(16);
      await expect(page.locator('footer')).toContainText('ĐT76, Cồn Tiên, Quảng Trị, Việt Nam');
      await expect(page.locator('footer a[href="tel:+84827896494"]')).toContainText('0827896494');
      await expect(
        page.locator('footer a[href="https://www.facebook.com/groups/1854249662592518"]'),
      ).toBeVisible();
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        result.violations.map((item) => ({
          id: item.id,
          targets: item.nodes.map((node) => node.target),
        })),
      ).toEqual([]);
    }
  });
}

test('illustrative clips do not request video bytes until explicit play, including reduced motion', async ({
  page,
}) => {
  let clipRequests = 0;
  page.on('request', (request) => {
    if (request.url().includes('/video/craft-detail.mp4')) clipRequests++;
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const illustration = page.locator('.illustration-video').first();
  await illustration.scrollIntoViewIfNeeded();
  await expect(illustration.locator('video')).toHaveCount(0);
  expect(clipRequests).toBe(0);
  await illustration.getByRole('button').click();
  await expect(illustration.locator('video')).toBeFocused();
  await expect(illustration.locator('video')).toHaveAttribute('controls', '');
  await expect(illustration.locator('video')).toHaveAttribute('poster', /.+/);
  await expect.poll(() => clipRequests).toBeGreaterThan(0);
});
