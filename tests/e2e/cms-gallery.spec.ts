import { test, expect } from '@playwright/test';

for (const kind of ['articles', 'services'] as const) {
  test(`${kind}: upload, describe, reorder, remove and persist gallery without changing publication before publish`, async ({
    page,
  }) => {
    test.skip(
      process.env.APP_MODE !== 'mock',
      'Synthetic gallery lifecycle runs only in the isolated mock server.',
    );
    const login = await page.request.post('/api/admin/login', {
      headers: {
        Origin: new URL(
          page.url() === 'about:blank' ? `http://127.0.0.1:${process.env.V2_E2E_PORT}` : page.url(),
        ).origin,
      },
      data: { email: process.env.LOCAL_ADMIN_EMAIL, password: process.env.LOCAL_ADMIN_PASSWORD },
    });
    expect(login.ok()).toBe(true);
    const session = await login.json();
    const endpoint =
      kind === 'articles' ? '/api/admin/articles' : '/api/admin/content?kind=service';
    const records = (await (await page.request.get(endpoint)).json()).data;
    let record = records.find((row: { published: unknown }) => row.published);
    expect(record).toBeTruthy();
    if (record.draft.gallery?.length) {
      const target =
        kind === 'articles'
          ? `/api/admin/articles/${record.id}`
          : `/api/admin/content/${record.id}`;
      const reset = await page.request.patch(target, {
        headers: {
          Origin: `http://127.0.0.1:${process.env.V2_E2E_PORT}`,
          'x-csrf-token': session.csrfToken,
        },
        data: { action: 'save', version: record.version, draft: { ...record.draft, gallery: [] } },
      });
      expect(reset.ok()).toBe(true);
      record = (await reset.json()).data;
    }
    await page.goto(`/admin/${kind}`);
    await page
      .locator('tr')
      .filter({ hasText: record.draft.title })
      .getByRole('button', { name: /Chỉnh sửa|Sửa/, exact: true })
      .click();
    const gallery = page
      .locator('fieldset')
      .filter({ has: page.locator('legend', { hasText: 'Thư viện ảnh phụ' }) });
    await gallery.locator('input[type=file]').last().setInputFiles('public/images/workshop.jpg');
    await expect(gallery.getByLabel('Mô tả ảnh 1', { exact: true })).toBeVisible();
    await gallery.getByLabel('Mô tả ảnh 1', { exact: true }).fill('Góc xưởng');
    await gallery
      .getByLabel('Nguồn và quyền sử dụng ảnh 1', { exact: true })
      .fill('Fixture có quyền sử dụng');
    await gallery
      .locator('input[type=file]')
      .last()
      .setInputFiles('public/images/service-ceiling.jpg');
    await gallery.getByLabel('Mô tả ảnh 2', { exact: true }).fill('Trần hoàn thiện');
    await gallery
      .getByLabel('Nguồn và quyền sử dụng ảnh 2', { exact: true })
      .fill('Fixture có quyền sử dụng');
    await gallery.getByRole('button', { name: 'Đưa ảnh 2 lên', exact: true }).click();
    await expect(gallery.getByLabel('Mô tả ảnh 1', { exact: true })).toHaveValue('Trần hoàn thiện');
    await gallery.getByRole('button', { name: 'Gỡ ảnh 2', exact: true }).click();
    await expect(gallery.getByRole('img')).toHaveCount(1);
    await page.getByRole('button', { name: 'Lưu bản làm việc', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Xuất bản', exact: true })).toBeEnabled();
    const saved = (await (await page.request.get(endpoint)).json()).data.find(
      (row: { id: string }) => row.id === record.id,
    );
    expect(saved.draft.gallery).toHaveLength(1);
    expect(saved.draft.gallery[0].alt).toBe('Trần hoàn thiện');
    expect(saved.published).toEqual(record.published);
    const target =
      kind === 'articles' ? `/api/admin/articles/${record.id}` : `/api/admin/content/${record.id}`;
    const headers = {
      Origin: `http://127.0.0.1:${process.env.V2_E2E_PORT}`,
      'x-csrf-token': session.csrfToken,
    };
    const published = await page.request.patch(target, {
      headers,
      data: { action: 'publish', version: saved.version },
    });
    expect(published.ok()).toBe(true);
    await page.goto(`/${kind === 'articles' ? 'news' : 'services'}/${record.draft.slug}`);
    const image = page.getByRole('img', { name: 'Trần hoàn thiện', exact: true });
    const imageUrl = new URL((await image.getAttribute('src'))!, page.url());
    expect(imageUrl.origin).toBe(new URL(page.url()).origin);
    expect(imageUrl.pathname).toBe(saved.draft.gallery[0].src);
    await expect
      .poll(() =>
        image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0),
      )
      .toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}
