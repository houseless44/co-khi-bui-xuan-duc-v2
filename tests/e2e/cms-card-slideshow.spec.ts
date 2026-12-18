import { test, expect } from '@playwright/test';

test('CMS images feed home/service cards; slides move independently, pause and respect reduced motion', async ({
  page,
}) => {
  test.skip(
    process.env.APP_MODE !== 'mock',
    'Writes synthetic CMS data only in the isolated mock runtime.',
  );
  const origin = `http://127.0.0.1:${process.env.V2_E2E_PORT}`;
  const login = await page.request.post('/api/admin/login', {
    headers: { Origin: origin },
    data: { email: process.env.LOCAL_ADMIN_EMAIL, password: process.env.LOCAL_ADMIN_PASSWORD },
  });
  expect(login.ok()).toBe(true);
  const session = await login.json();
  const headers = { Origin: origin, 'x-csrf-token': session.csrfToken };
  const row = (await (await page.request.get('/api/admin/content?kind=service')).json()).data.find(
    (record: { draft: { slug: string } }) => record.draft.slug === 'han-nhom',
  );
  const draft = {
    ...row.draft,
    image: '/images/service-ceiling.jpg',
    gallery: [
      { src: '/images/workshop.jpg', alt: 'Khung trong xưởng', credit: 'Fixture' },
      { src: '/images/project-gate.jpg', alt: 'Khung cổng', credit: 'Fixture' },
    ],
  };
  const saved = await page.request.patch(`/api/admin/content/${row.id}`, {
    headers,
    data: { action: 'save', version: row.version, draft },
  });
  expect(saved.ok()).toBe(true);
  const published = await page.request.patch(`/api/admin/content/${row.id}`, {
    headers,
    data: { action: 'publish', version: (await saved.json()).data.version },
  });
  expect(published.ok()).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of ['/', '/services']) {
    await page.goto(path);
    const card = page
      .locator('.service-card')
      .filter({ has: page.getByRole('link', { name: row.draft.title, exact: false }) })
      .first();
    await expect(card.locator('.card-slideshow img')).toHaveAttribute(
      'src',
      /service-ceiling.jpg$/,
    );
    await expect(card.locator('.card-slideshow')).toHaveAttribute('data-image-count', '3');
    await expect(card.getByRole('button', { name: /Tạm dừng ảnh|Phát ảnh/ })).toHaveCount(0);
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const carousel = page
    .locator('.service-card')
    .filter({ hasText: row.draft.title })
    .locator('.card-slideshow')
    .first();
  await carousel.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await expect(carousel).toHaveAttribute('data-current', '1');
  await expect(carousel).not.toHaveAttribute('data-current', '1', { timeout: 15000 });
  await carousel.getByRole('button', { name: /Tạm dừng ảnh/ }).click();
  const position = await carousel.getAttribute('data-current');
  await page.waitForTimeout(10500);
  await expect(carousel).toHaveAttribute('data-current', position!);
  await carousel.getByRole('button', { name: /Phát ảnh/ }).click();
  await carousel
    .getByRole('button', { name: /Tạm dừng ảnh/ })
    .evaluate((button: HTMLButtonElement) => button.blur());
  await page.mouse.move(0, 0);
  await expect(carousel).not.toHaveAttribute('data-current', position!, { timeout: 15000 });
  expect(await page.locator('a button').count()).toBe(0);
});
