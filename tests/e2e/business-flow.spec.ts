import { testOrigin } from './support/origin';
import { test, expect, type APIRequestContext } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';

const origin = testOrigin;
async function login(request: APIRequestContext) {
  const response = await request.post('/api/admin/login', {
    headers: { origin },
    data: { email: process.env.LOCAL_ADMIN_EMAIL, password: process.env.LOCAL_ADMIN_PASSWORD },
  });
  expect(response.status()).toBe(200);
  return (await response.json()).csrfToken as string;
}

test('backend denies private reads, forged origin and missing CSRF', async ({ request }) => {
  expect((await request.get('/api/admin/requests')).status()).toBe(401);
  expect((await request.get('/api/admin/content')).status()).toBe(401);
  expect(
    (
      await request.post('/api/chat', {
        headers: { origin: 'https://attacker.test' },
        data: { messages: [{ role: 'user', content: 'mái tôn' }] },
      })
    ).status(),
  ).toBe(403);
  await login(request);
  expect(
    (
      await request.patch('/api/admin/content/service-1', {
        data: { action: 'hide', version: 1 },
        headers: { origin },
      })
    ).status(),
  ).toBe(403);
});

test('publication → contact snapshot → changed revision → trash/restore', async ({ request }) => {
  const csrf = await login(request);
  const headers = { origin, 'x-csrf-token': csrf };
  const suffix = randomUUID().slice(0, 8);
  const draft = {
    title: `Dịch vụ kiểm thử ${suffix}`,
    slug: `test-service-${suffix}`,
    category: 'Kiểm thử',
    summary: 'Bản được công bố ban đầu.',
    description: 'Nội dung thử nghiệm trong bộ nhớ local.',
    image: '/images/service-roof.jpg',
    scope: ['Trao đổi nhu cầu'],
  };
  let response = await request.post('/api/admin/content', {
    headers,
    data: { kind: 'service', draft },
  });
  expect(response.status()).toBe(200);
  let record = (await response.json()).data;
  const mutation = async (action: string, extra = {}) => {
    const result = await request.patch(`/api/admin/content/${record.id}`, {
      headers,
      data: { action, version: record.version, ...extra },
    });
    expect(result.status()).toBe(200);
    record = (await result.json()).data;
  };
  const publicList = async () =>
    (await (await request.get('/api/public/services')).json()).data as {
      id: string;
      title: string;
    }[];
  expect((await publicList()).find((item) => item.id === record.id)).toBeUndefined();
  await mutation('publish');
  expect((await request.get(`/services/${draft.slug}`)).status()).toBe(200);
  await mutation('save', { draft: { ...draft, title: 'Bản chỉnh sửa chưa xuất bản' } });
  expect((await publicList()).find((item) => item.id === record.id)?.title).toBe(draft.title);
  const form = {
    name: 'Người thử nghiệm',
    phone: '0912345678',
    serviceId: record.id,
    serviceRevision: 1,
    description: 'Nhu cầu thử nghiệm',
  };
  const idempotency = randomUUID();
  response = await request.post('/api/contact-requests', {
    headers: { origin, 'Idempotency-Key': idempotency },
    data: form,
  });
  expect(response.status()).toBe(200);
  const receipt = (await response.json()).receipt;
  await mutation('publish');
  response = await request.post('/api/contact-requests', {
    headers: { origin, 'Idempotency-Key': randomUUID() },
    data: form,
  });
  expect(response.status()).toBe(409);
  expect((await response.json()).error.code).toBe('SERVICE_CHANGED');
  await mutation('trash');
  expect((await request.get(`/services/${draft.slug}`)).status()).toBe(404);
  response = await request.post('/api/contact-requests', {
    headers: { origin, 'Idempotency-Key': idempotency },
    data: form,
  });
  expect((await response.json()).receipt).toBe(receipt);
  const requests = (await (await request.get('/api/admin/requests')).json()).data;
  const submitted = requests.find((item: { receipt: string }) => item.receipt === receipt);
  expect(submitted.serviceSnapshot.title).toBe(draft.title);
  expect(submitted.serviceSnapshot.revision).toBe(1);
  response = await request.patch(`/api/admin/requests/${submitted.id}`, {
    headers,
    data: { status: 'contacted', version: 1 },
  });
  expect((await response.json()).data.status).toBe('contacted');
  await mutation('restore');
  expect(record.visibility).toBe('draft');
  expect((await publicList()).find((item) => item.id === record.id)).toBeUndefined();
});

test('public page, chatbot handoff and explicit contact submission', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.goto('/');
  expect(response?.headers()['x-robots-tag']).toContain('noindex');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await page.getByRole('button', { name: /Tư vấn hạng mục/ }).click();
  await page.getByRole('button', { name: 'Nhà tôi bị dột mái tôn, tôi muốn sửa lại.' }).click();
  await expect(page.getByRole('log')).toContainText('Mái tôn');
  await page.getByRole('button', { name: 'Kiểm tra thông tin tại biểu mẫu' }).click();
  await expect(page).toHaveURL('/contact');
  await expect(page.getByLabel('Dịch vụ quan tâm')).toHaveValue('service-3');
  await expect(page.getByLabel('Họ và tên')).toHaveValue('');
  await page.getByLabel('Họ và tên').fill('Khách thử nghiệm');
  await page.getByLabel('Số điện thoại').fill('0912345678');
  await page.getByRole('button', { name: 'Gửi yêu cầu tư vấn', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Yêu cầu đã được tiếp nhận' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

for (const width of [320, 375, 768, 1024, 1440]) {
  test(`public layout, accessibility and reduced motion at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('video')).not.toHaveAttribute('src', /.+/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      result.violations.map((item) => ({
        id: item.id,
        targets: item.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
    await page.evaluate(async () => {
      for (let top = 0; top < document.body.scrollHeight; top += innerHeight) {
        window.scrollTo(0, top);
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      window.scrollTo(0, 0);
    });
    // Horizontal carousel slides intentionally retain lazy images off-screen.
    await page.waitForFunction(() =>
      [...document.images].every((image) => {
        const rect = image.getBoundingClientRect();
        const inViewport =
          rect.right > 0 && rect.left < innerWidth && rect.bottom > 0 && rect.top < innerHeight;
        return !inViewport || image.complete;
      }),
    );
    await page.screenshot({ path: `.artifacts/home-${width}.png`, fullPage: true });
    if (width === 320) await page.screenshot({ path: '.artifacts/home-mobile-viewport.png' });
    if (width < 800) {
      await page.getByRole('button', { name: 'Mở điều hướng' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button', { name: 'Mở điều hướng' })).toBeFocused();
    }
  });
}

test('administrator login, draft save, publication and logout through the UI', async ({ page }) => {
  await page.goto('/admin/services');
  await expect(page).toHaveURL('/admin/login');
  await page.getByLabel('Email').fill(process.env.LOCAL_ADMIN_EMAIL!);
  await page.getByLabel('Mật khẩu').fill(process.env.LOCAL_ADMIN_PASSWORD!);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL('/admin/requests');
  await page.getByLabel('Lọc theo trạng thái').selectOption('contacted');
  await expect(page.locator('tbody .badge').first()).toHaveText('Đã liên hệ');
  await page.getByRole('link', { name: 'Dịch vụ', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm dịch vụ' }).click();
  const suffix = randomUUID().slice(0, 8);
  await page.getByLabel('Tiêu đề', { exact: true }).fill(`Dịch vụ trình duyệt ${suffix}`);
  await page.getByLabel('Đường dẫn (slug)').fill(`browser-service-${suffix}`);
  await page.getByLabel('Phân loại', { exact: true }).fill('Gia công');
  await page.getByLabel('Mô tả ngắn').fill('Nội dung kiểm thử bản công bố.');
  await page.getByLabel('Nội dung chi tiết').fill('Khách mô tả nhu cầu và chủ động gửi biểu mẫu.');
  await page.getByLabel('Đường dẫn ảnh minh họa').fill('/images/service-roof.jpg');
  await page.getByRole('button', { name: 'Lưu bản làm việc', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã lưu bản làm việc');
  await page.getByRole('button', { name: 'Xuất bản', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã xuất bản');
  const row = page.getByRole('row').filter({ hasText: `Dịch vụ trình duyệt ${suffix}` });
  await row.getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Chuyển vào thùng rác');
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click();
  expect((await page.request.get(`/services/browser-service-${suffix}`)).status()).toBe(200);
  await row.getByRole('button', { name: 'Xóa', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole('link', { name: 'Thùng rác', exact: true }).click();
  await page
    .getByRole('row')
    .filter({ hasText: `Dịch vụ trình duyệt ${suffix}` })
    .getByRole('button', { name: 'Khôi phục' })
    .click();
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã khôi phục về Nháp');
  expect((await page.request.get(`/services/browser-service-${suffix}`)).status()).toBe(404);
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).first().click();
  await expect(page).toHaveURL('/admin/login');
  expect((await page.request.get('/api/admin/content')).status()).toBe(401);
  await page.goBack();
  await expect(page).toHaveURL('/admin/login');
});

test('private local media becomes public only through an eligible publication', async ({
  request,
  playwright,
}) => {
  const anonymous = await playwright.request.newContext({ baseURL: origin });
  const csrf = await login(request);
  const headers = { origin, 'x-csrf-token': csrf };
  const image = await sharp({
    create: { width: 12, height: 8, channels: 3, background: '#142b49' },
  })
    .png()
    .toBuffer();
  const upload = await request.post('/api/admin/media', {
    headers,
    multipart: { file: { name: 'example.png', mimeType: 'image/png', buffer: image } },
  });
  expect(upload.status()).toBe(200);
  const media = (await upload.json()).data;
  expect((await anonymous.get(media.url)).status()).toBe(404);
  expect((await request.get(media.url)).status()).toBe(200);
  const suffix = randomUUID().slice(0, 8);
  const draft = {
    title: 'Ảnh thử nghiệm',
    slug: `media-test-${suffix}`,
    category: 'Minh họa',
    summary: 'Ảnh thử nghiệm local.',
    description: 'Nội dung minh họa.',
    image: media.url,
    scope: [],
  };
  const create = await request.post('/api/admin/content', {
    headers,
    data: { kind: 'project', draft },
  });
  expect(create.status()).toBe(200);
  const record = (await create.json()).data;
  await request.patch(`/api/admin/content/${record.id}`, {
    headers,
    data: { action: 'publish', version: 1 },
  });
  const publicImage = await anonymous.get(media.url);
  expect(publicImage.status()).toBe(200);
  expect(publicImage.headers()['content-type']).toBe('image/webp');
  expect(publicImage.headers()['cache-control']).toContain('no-store');
  await request.patch(`/api/admin/content/${record.id}`, {
    headers,
    data: { action: 'hide', version: 2 },
  });
  expect((await anonymous.get(media.url)).status()).toBe(404);
  await anonymous.dispose();
});

test('SEO metadata, unavailable URL and navigation pages return correct HTML', async ({
  page,
  request,
}) => {
  for (const path of ['/services', '/services/mai-ton', '/projects', '/about', '/contact']) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('head meta[name="description"]')).toHaveAttribute('content', /.+/);
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      result.violations.map((item) => ({
        id: item.id,
        targets: item.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  }
  expect((await request.get('/services/not-existing')).status()).toBe(404);
  expect((await request.get('/services/invalid_slug')).status()).toBe(404);
});

test('contact form requires explicit review when its selected service changes', async ({
  page,
}) => {
  const csrf = await login(page.request);
  const headers = { origin, 'x-csrf-token': csrf };
  const suffix = randomUUID().slice(0, 8);
  const draft = {
    title: `Dịch vụ thay đổi ${suffix}`,
    slug: `revision-form-${suffix}`,
    category: 'Kiểm thử',
    summary: 'Nội dung trước cập nhật.',
    description: 'Nhu cầu cần trao đổi trực tiếp.',
    image: '/images/service-roof.jpg',
    scope: [],
  };
  const created = (
    await (
      await page.request.post('/api/admin/content', { headers, data: { kind: 'service', draft } })
    ).json()
  ).data;
  await page.request.patch(`/api/admin/content/${created.id}`, {
    headers,
    data: { action: 'publish', version: 1 },
  });
  await page.goto('/contact');
  await page.getByLabel('Họ và tên').fill('Khách thử phiên bản');
  await page.getByLabel('Số điện thoại').fill('0912345678');
  await page.getByLabel('Dịch vụ quan tâm').selectOption(created.id);
  await page.getByLabel('Mô tả yêu cầu').fill('Cần làm rõ nhu cầu trước khi tiếp nhận.');
  await page.request.patch(`/api/admin/content/${created.id}`, {
    headers,
    data: {
      action: 'save',
      version: 2,
      draft: { ...draft, summary: 'Nội dung sau cập nhật để khách kiểm tra.' },
    },
  });
  await page.request.patch(`/api/admin/content/${created.id}`, {
    headers,
    data: { action: 'publish', version: 3 },
  });
  const submit = page.getByRole('button', { name: 'Gửi yêu cầu tư vấn', exact: true });
  await submit.click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Thông tin dịch vụ đã thay đổi' }),
  ).toBeVisible();
  await expect(submit).toBeDisabled();
  await page.getByRole('button', { name: 'Đã kiểm tra, sử dụng bản mới' }).click();
  await expect(page.getByLabel('Họ và tên')).toHaveValue('Khách thử phiên bản');
  await submit.click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Yêu cầu đã được tiếp nhận' }),
  ).toBeVisible();
});
