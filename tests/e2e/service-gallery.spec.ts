import { expect, test } from '@playwright/test';
test('service cards have dedicated images and ceiling gallery supports buttons, keyboard and touch scrolling', async ({
  page,
}) => {
  await page.goto('/services');
  await expect(page.locator('.service-grid .card-image img')).toHaveCount(5);
  await page.goto('/services/tran-la-phong');
  const gallery = page.locator('.service-gallery');
  await expect(gallery.locator('img')).toHaveCount(3);
  const track = gallery.locator('.carousel-track');
  await gallery.getByRole('button', { name: /Xem tiếp/ }).click();
  await expect(gallery.locator('[aria-live]')).toHaveText('2 / 3');
  await track.focus();
  await track.press('ArrowRight');
  await expect(gallery.locator('[aria-live]')).toHaveText('3 / 3');
  await expect(gallery.getByRole('button', { name: /Xem tiếp/ })).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 844 });
  await track.evaluate((el) => el.scrollTo({ left: 0, behavior: 'instant' }));
  await expect(gallery.locator('[aria-live]')).toHaveText('1 / 3');
  await track.scrollIntoViewIfNeeded();
  const box = (await track.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const y = box.y + Math.min(150, box.height / 2);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: box.x + box.width - 20, y }],
  });
  for (let step = 1; step <= 8; step++)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: box.x + box.width - 20 - (step * (box.width - 50)) / 8, y }],
    });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(gallery.locator('[aria-live]')).toHaveText(/[23] \/ 3/);
  await cdp.detach();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Gửi yêu cầu tư vấn', exact: true }).first().click();
  await expect(page).toHaveURL(/\/contact#consultation-form$/);
  await expect(page.locator('#serviceId option:checked')).toContainText('Trần');
  await expect(page.locator('.header-cta')).toHaveAttribute('href', '/contact#consultation-form');
});
