import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/trash',
}));
import { AdminTrash } from '../../src/components/admin-trash';

describe('unified CMS trash navigation', () => {
  it('offers services, projects and articles in the same trash view', () => {
    const html = renderToStaticMarkup(createElement(AdminTrash));
    expect(html).toContain('Dịch vụ');
    expect(html).toContain('Công trình');
    expect(html).toContain('Bài viết');
  });
});
