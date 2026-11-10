import { expect, test } from '@playwright/test';

test('audience filters reset the existing carousel and keep handoff editable', async ({ page }) => {
  let submissions = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/contact-requests'))
      submissions++;
  });
  await page.goto('/');
  const filters = page.getByRole('group', { name: 'Nhóm nhu cầu minh họa' });
  const group = filters.getByRole('button', { name: 'Cửa hàng', exact: true });
  await group.focus();
  await page.keyboard.press('Enter');
  await expect(group).toHaveAttribute('aria-pressed', 'true');
  const carousel = page.getByRole('region', { name: 'Bạn đang gặp tình huống nào?', exact: true });
  await expect(carousel.getByText('1 / 1', { exact: true }).first()).toBeVisible();
  await expect(carousel.getByRole('heading', { name: 'Cửa sắt đóng mở khó' })).toBeVisible();
  await expect(carousel.getByRole('heading', { name: 'Mái tôn bị dột khi trời mưa' })).toHaveCount(
    0,
  );
  await carousel.getByRole('button', { name: 'Tôi có nhu cầu tương tự' }).click();
  await expect(page).toHaveURL('/contact');
  const message = page.getByLabel('Mô tả yêu cầu', { exact: false });
  await expect(message).toHaveValue(/cửa sắt/);
  await message.fill('Tôi đã sửa mô tả theo hiện trạng cửa hàng.');
  await expect(message).toHaveValue('Tôi đã sửa mô tả theo hiện trạng cửa hàng.');
  await expect(page.getByLabel('Họ và tên', { exact: false })).toHaveValue('');
  expect(submissions).toBe(0);
});

test('switching audience keeps only illustrative contexts and returns to the first slide', async ({
  page,
}) => {
  await page.goto('/');
  const filters = page.getByRole('group', { name: 'Nhóm nhu cầu minh họa' });
  await filters.getByRole('button', { name: 'Doanh nghiệp', exact: true }).click();
  const carousel = page.getByRole('region', { name: 'Bạn đang gặp tình huống nào?', exact: true });
  await expect(carousel.getByText('1 / 2', { exact: true }).first()).toBeVisible();
  await carousel.getByRole('button', { name: /Xem tiếp:/ }).click();
  await expect(carousel.getByText('2 / 2', { exact: true }).first()).toBeVisible();
  await filters.getByRole('button', { name: 'Hộ gia đình', exact: true }).click();
  await expect(carousel.getByText('1 / 3', { exact: true }).first()).toBeVisible();
  await expect(filters).toContainText('không phải yêu cầu đã nhận từ khách hàng');
});
