import { test, expect } from '@playwright/test';

test('illustrative scenarios support scoped keyboard navigation and editable handoff without submission', async ({
  page,
}) => {
  let submissions = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/contact-requests'))
      submissions++;
  });
  await page.goto('/');
  const carousel = page.getByRole('region', { name: 'Bạn đang gặp tình huống nào?', exact: true });
  await expect(carousel.getByText('Tình huống minh họa', { exact: true }).first()).toBeVisible();
  const track = carousel.getByLabel('Bạn đang gặp tình huống nào?: dùng phím mũi tên để xem', {
    exact: true,
  });
  await track.focus();
  await page.keyboard.press('ArrowRight');
  await expect(carousel.getByText('2 / 6', { exact: true }).first()).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(carousel.getByText('1 / 6', { exact: true }).first()).toBeVisible();
  await carousel.getByRole('button', { name: 'Tôi có nhu cầu tương tự' }).first().click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(page.getByLabel('Họ và tên', { exact: false })).toHaveValue('');
  await expect(page.getByLabel('Số điện thoại', { exact: false })).toHaveValue('');
  await expect(page.getByLabel('Mô tả yêu cầu', { exact: false })).toHaveValue(
    /Tình huống tham khảo: mái tôn/,
  );
  await page
    .getByLabel('Mô tả yêu cầu', { exact: false })
    .fill('Nội dung tôi tự kiểm tra và sửa lại.');
  await expect(page.getByLabel('Mô tả yêu cầu', { exact: false })).toHaveValue(
    'Nội dung tôi tự kiểm tra và sửa lại.',
  );
  expect(submissions).toBe(0);
});

test('service detail only offers relevant samples and clearly marks illustrative feedback', async ({
  page,
}) => {
  await page.goto('/services/mai-ton');
  const examples = page.getByRole('region', { name: 'Bạn đang gặp tình huống nào?', exact: true });
  await expect(
    examples.getByRole('heading', { name: 'Mái tôn bị dột khi trời mưa' }),
  ).toBeVisible();
  await expect(
    examples.getByRole('heading', { name: 'Làm cổng phù hợp với mặt tiền' }),
  ).toHaveCount(0);
  await expect(page.getByText('Phản hồi giả lập minh họa', { exact: true })).toBeVisible();
  await expect(
    page.getByText(/không phải đánh giá hay xác nhận công trình từ khách hàng thực tế/),
  ).toBeVisible();
});
