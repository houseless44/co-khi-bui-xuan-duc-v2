import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { initialArticles } from '../../src/lib/article-fixtures';

test('unified trash finds and restores an article as Draft, preserving legacy route', async ({
  page,
  request,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;
  const login = await request.post('/api/admin/login', {
    headers: { origin },
    data: {
      email: process.env.LOCAL_ADMIN_EMAIL,
      password: process.env.LOCAL_ADMIN_PASSWORD,
    },
  });
  expect(login.status()).toBe(200);
  const headers = { origin, 'x-csrf-token': (await login.json()).csrfToken };
  const suffix = randomUUID().slice(0, 8);
  const title = `Bài kiểm thử thùng rác ${suffix}`;
  const created = await request.post('/api/admin/articles', {
    headers,
    data: {
      draft: {
        ...initialArticles()[0].draft,
        title,
        slug: `trash-${suffix}`,
      },
    },
  });
  expect(created.status()).toBe(200);
  let record = (await created.json()).data;
  for (const action of ['publish', 'trash']) {
    const changed = await request.patch(`/api/admin/articles/${record.id}`, {
      headers,
      data: { action, version: record.version },
    });
    expect(changed.status()).toBe(200);
    record = (await changed.json()).data;
  }
  await page.context().addCookies((await request.storageState()).cookies);
  await page.goto('/admin/trash');
  const choices = page.getByRole('group', { name: 'Loại nội dung trong thùng rác' });
  await choices.getByRole('button', { name: 'Bài viết', exact: true }).press('Enter');
  await expect(choices.getByRole('button', { name: 'Bài viết', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const row = page.getByRole('row').filter({ hasText: title });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Khôi phục', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(row).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('Đã khôi phục bài viết về Nháp.');
  const active = (await (await request.get('/api/admin/articles?trash=0')).json()).data.find(
    (item: { id: string }) => item.id === record.id,
  );
  expect(active.visibility).toBe('draft');
  expect(active.deletedAt).toBeNull();
  expect(active.published).toBeNull();
  expect((await request.get(`/news/trash-${suffix}`)).status()).toBe(404);
  await page.goto('/admin/trash?kind=article');
  await expect(
    page.getByRole('heading', { name: 'Thùng rác bài viết', exact: true }),
  ).toBeVisible();
  await page.goto('/admin/articles/trash');
  await expect(
    page.getByRole('heading', { name: 'Thùng rác bài viết', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('group', { name: 'Loại nội dung trong thùng rác' }).getByRole('button'),
  ).toHaveCount(3);
});
