import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PageIntro } from '../../src/components/page-intro';

const copy = {
  eyebrow: 'LIÊN HỆ',
  title: 'Trao đổi nhu cầu',
  description: 'Nội dung vẫn đọc được khi không có ảnh.',
};
describe('illustrated page introduction', () => {
  it('keeps a plain introduction available without media', () => {
    const html = renderToStaticMarkup(createElement(PageIntro, copy));
    expect(html).toContain('<h1>Trao đổi nhu cầu</h1>');
    expect(html).not.toContain('<figure');
  });
  it('server renders the image, bounded dimensions and honest caption independently of JavaScript', () => {
    const html = renderToStaticMarkup(
      createElement(PageIntro, {
        ...copy,
        media: {
          src: '/images/workshop.jpg',
          alt: 'Minh họa công việc gia công kim loại',
          caption: 'Bối cảnh nghề cơ khí',
        },
      }),
    );
    expect(html).toContain('page-intro--media');
    expect(html).toContain('<figure');
    expect(html).toContain('Hình ảnh minh họa');
    expect(html).toContain('không phải ảnh cơ sở Bùi Xuân Đức');
    expect(html).toContain('width="960"');
    expect(html).toContain(copy.description);
    expect(html).not.toContain('<video');
  });
});
