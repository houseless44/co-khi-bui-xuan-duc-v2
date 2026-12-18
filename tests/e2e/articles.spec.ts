import { testOrigin } from './support/origin';
import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { initialArticles } from '../../src/lib/article-fixtures';

const origin = testOrigin;
async function verifyPagination(
  page: Page,
  request: APIRequestContext,
  headers: Record<string, string>,
) {
  const records: { id: string; version: number }[] = [];
  const token = randomUUID().slice(0, 8);
  try {
    for (let index = 0; index < 10; index++) {
      const created = await request.post('/api/admin/articles', {
        headers,
        data: {
          draft: {
            ...initialArticles()[0].draft,
            title: `Kiến thức ${token} ${index}`,
            slug: `phan-trang-${token}-${index}`,
          },
        },
      });
      expect(created.status()).toBe(200);
      const row = (await created.json()).data;
      const published = await request.patch(`/api/admin/articles/${row.id}`, {
        headers,
        data: { action: 'publish', version: row.version },
      });
      expect(published.status()).toBe(200);
      records.push((await published.json()).data);
    }
    await page.goto(`/news?q=${token}&topic=welding`);
    await expect(page.locator('.article-card')).toHaveCount(9);
    await page.getByRole('link', { name: 'Trang sau', exact: false }).click();
    await expect(page).toHaveURL(new RegExp(`q=${token}&topic=welding&page=2`));
    await expect(page.locator('.article-card')).toHaveCount(1);
    await page.getByRole('link', { name: 'Trang trước', exact: false }).click();
    await expect(page.locator('.article-card')).toHaveCount(9);
  } finally {
    for (const row of records) {
      expect(
        (
          await request.patch(`/api/admin/articles/${row.id}`, {
            headers,
            data: { action: 'trash', version: row.version },
          })
        ).status(),
      ).toBe(200);
    }
  }
}
test('M2 publication lifecycle protects drafts, versions and historical dates', async ({
  request,
  playwright,
  page,
}) => {
  const anonymous = await playwright.request.newContext({ baseURL: origin });
  expect((await request.get('/api/admin/articles')).status()).toBe(401);
  expect((await request.get('/api/public/articles?q=a&q=b')).status()).toBe(400);
  const login = await request.post('/api/admin/login', {
    headers: { origin },
    data: {
      email: process.env.LOCAL_ADMIN_EMAIL,
      password: process.env.LOCAL_ADMIN_PASSWORD,
    },
  });
  expect(login.status()).toBe(200);
  const headers = { origin, 'x-csrf-token': (await login.json()).csrfToken };
  const uploaded = await request.post('/api/admin/media', {
    headers,
    multipart: {
      file: {
        name: 'illustration.jpg',
        mimeType: 'image/jpeg',
        buffer: readFileSync('public/images/service-roof.jpg'),
      },
    },
  });
  expect(uploaded.status()).toBe(200);
  const mediaUrl = (await uploaded.json()).data.url;
  expect((await anonymous.get(mediaUrl)).status()).toBe(404);
  const suffix = randomUUID().slice(0, 8);
  let draft = {
    title: `Bài kiểm thử ${suffix}`,
    slug: `bai-${suffix}`,
    summary: 'Nội dung công khai để kiểm thử.',
    topic: 'roofing',
    image: mediaUrl,
    imageAlt: 'Mái tôn minh họa',
    imageCredit: 'Ảnh minh họa, nguồn Pexels theo danh mục media của đồ án.',
    sections: [
      {
        heading: 'Chuẩn bị thông tin',
        body: 'Mô tả vị trí dột và hiện trạng để trao đổi khảo sát.',
      },
    ],
    sources: [{ title: 'Quy trình liên hệ', url: '/contact' }],
    seoTitle: '',
    seoDescription: '',
    relatedServiceIds: [],
    activityEvidence: '',
    activityVerified: false,
  };
  expect(
    (await request.post('/api/admin/articles', { headers: { origin }, data: { draft } })).status(),
  ).toBe(403);
  const created = await request.post('/api/admin/articles', { headers, data: { draft } });
  expect(created.status()).toBe(200);
  let record = (await created.json()).data;
  const mutate = async (action: string, extra = {}) => {
    const response = await request.patch(`/api/admin/articles/${record.id}`, {
      headers,
      data: { action, version: record.version, ...extra },
    });
    expect(response.status()).toBe(200);
    record = (await response.json()).data;
  };
  const detail = () => request.get(`/news/${draft.slug}`);
  expect((await detail()).status()).toBe(404);
  await mutate('publish');
  const firstDate = record.published.publishedAt;
  expect((await anonymous.get(mediaUrl)).status()).toBe(200);
  expect(record.published).not.toHaveProperty('activityEvidence');
  expect((await detail()).status()).toBe(200);
  draft = { ...draft, title: `Nội dung nháp ${suffix}` };
  await mutate('save', { draft });
  const list = await (await request.get(`/api/public/articles?q=${suffix}`)).json();
  expect(list.data.items[0].title).toBe(`Bài kiểm thử ${suffix}`);
  expect(JSON.stringify(list)).not.toContain('activityEvidence');
  expect(
    (
      await request.patch(`/api/admin/articles/${record.id}`, {
        headers,
        data: { action: 'publish', version: 1 },
      })
    ).status(),
  ).toBe(409);
  await mutate('publish');
  expect(record.published.publishedAt).toBe(firstDate);
  await mutate('hide');
  expect((await anonymous.get(mediaUrl)).status()).toBe(404);
  expect((await detail()).status()).toBe(404);
  await mutate('trash');
  await mutate('restore');
  expect(record.visibility).toBe('draft');
  expect(record.published).toBeNull();
  await mutate('publish');
  expect(record.published.revision).toBe(3);
  await mutate('trash');
  await anonymous.dispose();
  await verifyPagination(page, request, headers);
});

test('M2 search, latest articles, SSR and responsive accessibility', async ({ page, browser }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/news');
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.goto('/news');
  await page.getByLabel('Tìm theo nội dung', { exact: true }).fill('mai');
  await page.getByLabel('Chủ đề', { exact: true }).selectOption('roofing');
  await page.getByLabel('Tìm theo nội dung', { exact: true }).press('Enter');
  await expect(page).toHaveURL(/q=mai&topic=roofing/);
  await expect(page.locator('.article-card').first()).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(
    await page
      .locator('.article-card')
      .first()
      .evaluate((element) => getComputedStyle(element).transitionDuration),
  ).toBe('0s');
  await page.locator('.article-card h2 a').first().click();
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.article-sources')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('/news?page=0');
  await expect(page.locator('.article-empty[role="alert"]')).toBeVisible();
  await page.goto('/');
  await expect(page.locator('.latest-articles .article-card')).toHaveCount(3);
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const staticPage = await noJs.newPage();
  await staticPage.goto(`${origin}/news`);
  await expect(staticPage.locator('.article-card')).toHaveCount(6);
  await noJs.close();
});

test('M2 editor corrects slug collisions and recovers drafts after history navigation', async ({
  page,
  request,
}) => {
  const login = await request.post('/api/admin/login', {
    headers: { origin },
    data: {
      email: process.env.LOCAL_ADMIN_EMAIL,
      password: process.env.LOCAL_ADMIN_PASSWORD,
    },
  });
  expect(login.status()).toBe(200);
  const existing = (await (await request.get('/api/public/articles')).json()).data.items[0];
  await page.context().addCookies(await request.storageState().then((state) => state.cookies));
  await page.goto('/admin/requests');
  await page.getByRole('link', { name: 'Bài viết', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm bài viết', exact: true }).click();
  await page.getByLabel('Tiêu đề bài viết', { exact: true }).fill('Nội dung đang soạn cần giữ');
  await page.getByLabel('Đường dẫn bài viết (slug)', { exact: true }).fill(existing.slug);
  await page.getByRole('button', { name: 'Lưu bản làm việc', exact: true }).click();
  await expect(page.locator('.notice[role="alert"]')).toContainText('Đường dẫn');
  await page
    .getByLabel('Đường dẫn bài viết (slug)', { exact: true })
    .fill(`sua-slug-${randomUUID().slice(0, 8)}`);
  await expect(page.getByRole('button', { name: 'Lưu bản làm việc', exact: true })).toBeEnabled();
  await page.goBack();
  await page.goto('/admin/articles');
  await expect(page.getByLabel('Tiêu đề bài viết', { exact: true })).toHaveValue(
    'Nội dung đang soạn cần giữ',
  );
  await page.getByRole('button', { name: 'Lưu bản làm việc', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã lưu bản làm việc');
  await page
    .getByLabel('Tiêu đề bài viết', { exact: true })
    .fill('Bản soạn trước khi hết phiên upload');
  await page.context().clearCookies();
  await page.locator('input[type="file"]').setInputFiles('public/images/service-roof.jpg');
  await expect(page).toHaveURL(/\/admin\/login/);
  const renewed = await request.post('/api/admin/login', {
    headers: { origin },
    data: {
      email: process.env.LOCAL_ADMIN_EMAIL,
      password: process.env.LOCAL_ADMIN_PASSWORD,
    },
  });
  expect(renewed.status()).toBe(200);
  await page.context().addCookies((await request.storageState()).cookies);
  await page.goto('/admin/articles');
  await expect(page.getByLabel('Tiêu đề bài viết', { exact: true })).toHaveValue(
    'Bản soạn trước khi hết phiên upload',
  );
});

test('M2 administrator creates, publishes, hides, trashes and restores through the UI', async ({
  page,
  request,
}) => {
  const login = await request.post('/api/admin/login', {
    headers: { origin },
    data: {
      email: process.env.LOCAL_ADMIN_EMAIL,
      password: process.env.LOCAL_ADMIN_PASSWORD,
    },
  });
  expect(login.status()).toBe(200);
  await page.context().addCookies((await request.storageState()).cookies);
  const suffix = randomUUID().slice(0, 8);
  const title = `Bài biên tập kiểm thử ${suffix}`;
  const slug = `bien-tap-${suffix}`;
  await page.goto('/admin/articles');
  await page.getByRole('button', { name: 'Thêm bài viết', exact: true }).click();
  await page.getByLabel('Tiêu đề bài viết', { exact: true }).fill(title);
  await page.getByLabel('Đường dẫn bài viết (slug)', { exact: true }).fill(slug);
  await page
    .getByLabel('Tóm tắt bài viết', { exact: true })
    .fill('Nội dung thử nghiệm quy trình biên tập, không phải hoạt động xưởng có thật.');
  await page.getByLabel('Đường dẫn ảnh minh họa', { exact: true }).fill('/images/service-roof.jpg');
  await page.getByLabel('Mô tả ảnh cho người đọc', { exact: true }).fill('Mái tôn minh họa');
  await page
    .getByLabel('Nguồn và quyền sử dụng ảnh', { exact: true })
    .fill('Pexels, ảnh minh họa đã có trong danh mục media đồ án.');
  await page.getByRole('button', { name: 'Thêm phần nội dung', exact: true }).click();
  await page.getByLabel('Tiêu đề phần 1', { exact: true }).fill('Chuẩn bị yêu cầu');
  await page
    .getByLabel('Nội dung phần 1', { exact: true })
    .fill('Ghi nhận hiện trạng từ vị trí an toàn trước khi liên hệ tư vấn.');
  await page.getByRole('button', { name: 'Thêm nguồn tham khảo', exact: true }).click();
  await page.getByLabel('Tên nguồn 1', { exact: true }).fill('Thông tin liên hệ do Owner xác nhận');
  await page.getByLabel('URL nguồn 1', { exact: true }).fill('/contact');
  await page.getByRole('button', { name: 'Lưu bản làm việc', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã lưu');
  await page.getByRole('button', { name: 'Xuất bản', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã xuất bản');
  const row = page.getByRole('row').filter({ hasText: title });
  await row.getByRole('button', { name: 'Ẩn', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(row).toContainText('Đã ẩn');
  expect((await request.get(`/news/${slug}`)).status()).toBe(404);
  await row.getByRole('button', { name: 'Xóa', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole('link', { name: 'Xem bài viết đã xóa', exact: true }).click();
  await page
    .getByRole('row')
    .filter({ hasText: title })
    .getByRole('button', { name: 'Khôi phục', exact: true })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã khôi phục');
  await page.getByRole('link', { name: 'Về danh sách bài viết', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: title })).toContainText('Nháp');
  expect((await request.get(`/news/${slug}`)).status()).toBe(404);
});
