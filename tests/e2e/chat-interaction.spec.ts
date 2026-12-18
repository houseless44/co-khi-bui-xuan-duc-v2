import { test, expect } from '@playwright/test';

test('Enter sends once, Shift+Enter keeps a newline, and AI reply is visible', async ({ page }) => {
  let calls = 0;
  await page.route('**/api/chat', async (route) => {
    calls++;
    await route.fulfill({
      json: {
        data: {
          mode: 'openai',
          answer: 'Tôi có thể hỗ trợ tư vấn mái tôn. Bạn cho biết hiện trạng được không?',
        },
      },
    });
  });
  await page.goto('/');
  await page.locator('.chat-launcher').click();
  const input = page.locator('#chat-input');
  await input.fill('Tôi cần sửa mái');
  await input.press('Shift+Enter');
  await expect(input).toHaveValue('Tôi cần sửa mái\n');
  expect(calls).toBe(0);
  await input.press('Enter');
  await expect(page.locator('.chat-message.assistant').last()).toContainText('hiện trạng');
  expect(calls).toBe(1);
  await expect(page.locator('.chat-provider-status')).toHaveText('AI đang hoạt động');
  await expect(input).toHaveValue('');
});

test('fallback is disclosed and still offers the independent contact form', async ({ page }) => {
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      json: { data: { mode: 'fallback', answer: 'Bạn có thể liên hệ trực tiếp với cơ sở.' } },
    }),
  );
  await page.goto('/');
  await page.locator('.chat-launcher').click();
  await page.locator('#chat-input').fill('Tôi cần tư vấn');
  await page.locator('.chat-compose button[type=submit]').click();
  await expect(page.locator('.chat-provider-status')).toContainText('tạm thời không khả dụng');
  await page.locator('.chat-handoff').click();
  await expect(page).toHaveURL('/contact');
});

test('long conversation retains the initial canopy choice in a bounded request', async ({
  page,
}) => {
  let last: { messages: { role: string; content: string }[] } = { messages: [] };
  await page.route('**/api/chat', async (route) => {
    last = route.request().postDataJSON();
    await route.fulfill({
      json: { data: { mode: 'openai', answer: 'Đã ghi nhận thông tin bạn bổ sung.' } },
    });
  });
  await page.goto('/');
  await page.locator('.chat-launcher').click();
  for (let i = 0; i < 15; i++) {
    const received = page.waitForResponse((r) => r.url().endsWith('/api/chat'));
    await page
      .locator('#chat-input')
      .fill(i === 0 ? 'Tôi chọn mái che, không phải mái lợp.' : 'Thông tin bổ sung ' + i);
    await page.locator('#chat-input').press('Enter');
    await received;
    await expect(page.locator('.chat-compose button')).toBeDisabled();
    await expect(page.locator('.chat-message.assistant')).toHaveCount(i + 2);
  }
  expect(last.messages.length).toBeLessThanOrEqual(24);
  expect(last.messages.some((m) => m.content.includes('Tôi chọn mái che'))).toBe(true);
  expect(last.messages.at(-1)?.content).toBe('Thông tin bổ sung 14');
  expect(new TextEncoder().encode(JSON.stringify(last)).length).toBeLessThanOrEqual(16_384);
});
