import { testOrigin } from './support/origin';
import { test, expect } from '@playwright/test';

test('chat and video failure retain the independent contact route', async ({ page }) => {
  await page.route('**/video/workshop.mp4', (route) => route.abort());
  await page.route('**/api/chat', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('button', { name: 'Phát video nền' }).click();
  await expect(page.getByRole('button', { name: 'Phát video nền' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'Khám phá dịch vụ' }).first()).toBeVisible();
  await page.getByRole('button', { name: /Tư vấn hạng mục/ }).click();
  await page.getByRole('button', { name: 'Nhà tôi bị dột mái tôn, tôi muốn sửa lại.' }).click();
  await page.getByRole('button', { name: 'Mở biểu mẫu liên hệ' }).click();
  await expect(page).toHaveURL('/contact');
  await expect(page.getByLabel('Họ và tên')).toBeEditable();
  await expect(page.getByRole('button', { name: 'Gửi yêu cầu tư vấn', exact: true })).toBeEnabled();
});

test('lost authentication while editing does not publish or report success', async ({
  page,
  context,
}) => {
  const response = await page.request.post('/api/admin/login', {
    headers: { origin: testOrigin },
    data: { email: process.env.LOCAL_ADMIN_EMAIL, password: process.env.LOCAL_ADMIN_PASSWORD },
  });
  expect(response.status()).toBe(200);
  await page.goto('/admin/services');
  await page
    .getByRole('row')
    .filter({ hasText: 'Hàn nhôm' })
    .getByRole('button', { name: 'Chỉnh sửa', exact: true })
    .click();
  await page.getByLabel('Tiêu đề', { exact: true }).fill('Nội dung không được lưu khi hết phiên');
  await context.clearCookies();
  await page.getByRole('button', { name: 'Lưu bản làm việc', exact: true }).click();
  await expect(page).toHaveURL('/admin/login');
  const services = (await (await page.request.get('/api/public/services')).json()).data;
  expect(services.find((service: { id: string }) => service.id === 'service-1').title).toBe(
    'Hàn nhôm',
  );
});
