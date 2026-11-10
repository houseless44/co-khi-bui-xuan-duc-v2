import { expect, test } from '@playwright/test';

test('location uses address search without an unverified pin or background map requests', async ({
  page,
}) => {
  const mapsRequests: string[] = [];
  page.on('request', (request) => {
    if (/google\.(com|vn)|googleapis\.com|gstatic\.com/.test(new URL(request.url()).hostname))
      mapsRequests.push(request.url());
  });
  await page.goto('/contact');
  const location = page.getByRole('region', { name: 'Địa chỉ và tra cứu bản đồ' });
  const link = location.getByRole('link', { name: /Tìm địa chỉ & chỉ đường/ });
  const url = new URL((await link.getAttribute('href'))!);
  expect(url.origin).toBe('https://www.google.com');
  expect(url.pathname).toBe('/maps/search/');
  expect(url.searchParams.get('api')).toBe('1');
  expect(url.searchParams.get('query')).toBe('ĐT76, Cồn Tiên, Quảng Trị, Việt Nam');
  expect([...url.searchParams.keys()].sort()).toEqual(['api', 'query']);
  await expect(location).toContainText('chưa phải vị trí ghim đã xác nhận');
  await expect(location.locator('iframe')).toHaveCount(0);
  expect(mapsRequests).toEqual([]);
  await expect(page.getByLabel('Mô tả yêu cầu', { exact: false })).toBeEditable();
});

test('static knowledge links remain in approved page types and navigate to useful content', async ({
  page,
}) => {
  await page.goto('/');
  const preview = page.locator('.guide-preview-grid');
  await expect(preview.locator('.guide-card')).toHaveCount(3);
  const link = preview.getByRole('link').first();
  await link.click();
  await expect(page).toHaveURL(/\/about#guide-/);
  const target = new URL(page.url()).hash;
  await expect(page.locator(target)).toBeInViewport();
  await expect(page.locator(target)).toContainText('10/11/2026');
  await expect(page.locator('.guide-detail')).toHaveCount(6);
  await expect(page.locator('h1')).toHaveCount(1);
});

for (const width of [390, 1440]) {
  test(`owner typography revision is readable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.locator('.topline a[href="tel:+84827896494"]')).toBeVisible();
    await expect(page.locator('.topline').getByRole('link', { name: /Facebook/ })).toBeVisible();
    const font = await page
      .locator('body')
      .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(font).toBeCloseTo(width < 800 ? 16 : 16.2, 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('guide illustrations keep their editorial aspect ratio on desktop and mobile', async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/about#workshop-guides');
    const image = page.locator('.guide-detail-image img').first();
    await image.scrollIntoViewIfNeeded();
    const box = await image.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width / box!.height).toBeCloseTo(1.5, 1);
  }
});
