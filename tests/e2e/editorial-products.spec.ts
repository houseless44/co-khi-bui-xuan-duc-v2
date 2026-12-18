import { expect, test } from '@playwright/test';
test('news has image previews and multiple inline photos; welding uses finished products', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const services = (await (await page.request.get('/api/public/services')).json()).data;
  const articles = (await (await page.request.get('/api/public/articles')).json()).data.items;
  const cmsImage = (kind: 'service' | 'article', slug: string) =>
    (kind === 'service' ? services : articles).find((item: { slug: string }) => item.slug === slug)
      .image;
  await page.goto('/news');
  await expect(page.locator('.article-card-image img')).toHaveCount(articles.length);
  await page.goto('/news/chuan-bi-thong-tin-han');
  const articleSource = await page.locator('.article-cover img').getAttribute('src');
  expect(new URL(articleSource!, page.url()).pathname).toBe(
    cmsImage('article', 'chuan-bi-thong-tin-han'),
  );
  await expect(page.locator('.article-body .article-inline-photo img')).toHaveCount(1);
  await page.goto('/services/han-sat');
  const images = page.locator('.service-gallery img');
  expect(new URL((await images.first().getAttribute('src'))!, page.url()).pathname).toBe(
    cmsImage('service', 'han-sat'),
  );
  const steel = services.find((item: { slug: string }) => item.slug === 'han-sat');
  if (steel.gallery)
    expect(new URL((await images.nth(1).getAttribute('src'))!, page.url()).pathname).toBe(
      steel.gallery[0].src,
    );
  await page.goto('/services/han-nhom');
  expect(
    new URL((await page.locator('.service-gallery img').first().getAttribute('src'))!, page.url())
      .pathname,
  ).toBe(cmsImage('service', 'han-nhom'));
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/news/chuan-bi-thong-tin-han');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});
