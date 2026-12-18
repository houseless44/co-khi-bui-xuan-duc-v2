import { test, expect } from '@playwright/test';

test('uploaded article cover remains visible with its filename after the request finishes', async ({
  page,
}) => {
  await page.route('**/api/admin/session', (route) =>
    route.fulfill({ json: { authenticated: true, csrfToken: 'mock-csrf' } }),
  );
  await page.route('**/api/admin/articles?*', (route) => route.fulfill({ json: { data: [] } }));
  await page.route('**/api/public/services', (route) => route.fulfill({ json: { data: [] } }));
  await page.route('**/api/admin/media', (route) =>
    route.fulfill({ json: { data: { url: '/images/workshop.jpg' } } }),
  );
  await page.goto('/admin/articles');
  await page.getByRole('button', { name: /Tạo bài|Thêm bài|Viết bài/ }).click();
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'cover.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from('mock intercepted upload'),
    });
  await expect(page.getByText('Đã tải: cover.jpg', { exact: true })).toBeVisible();
  const source = await page.getByRole('img', { name: 'Ảnh bìa bản làm việc' }).getAttribute('src');
  expect(new URL(source!, page.url()).href).toBe(new URL('/images/workshop.jpg', page.url()).href);
  await page
    .getByRole('img', { name: 'Ảnh bìa bản làm việc' })
    .evaluate(async (image: HTMLImageElement) => {
      image.loading = 'eager';
      await image.decode();
    });
  await expect(page.locator('input[type=file]').first()).toHaveValue(/cover.jpg$/);
});
