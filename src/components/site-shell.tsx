'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowUpRight, Menu, X, MoveUpRight } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChatWidget } from './chat-widget';
import { businessProfile } from '@/lib/business-profile';
import { MotionSystem } from './motion-system';

const links = [
  ['/', 'Trang chủ'],
  ['/services', 'Dịch vụ'],
  ['/projects', 'Công trình'],
  ['/news', 'Tin tức'],
  ['/about', 'Giới thiệu'],
  ['/contact', 'Liên hệ'],
];
export function Brand() {
  return (
    <Link className="brand" href="/">
      <span className="brand-mark" aria-hidden="true">
        Đ<span>·</span>
      </span>
      <span>
        BÙI XUÂN ĐỨC<small>CƠ KHÍ & THI CÔNG</small>
      </span>
      <span className="sr-only">— Trang chủ</span>
    </Link>
  );
}
export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    if (pathname.startsWith('/admin')) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (header.current) header.current.dataset.scrolled = String(window.scrollY > 24);
    };
    const scroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', scroll);
      window.cancelAnimationFrame(frame);
    };
  }, [pathname]);
  if (pathname.startsWith('/admin')) return <>{children}</>;
  return (
    <>
      <a href="#main-content" className="skip-link">
        Đến nội dung chính
      </a>
      <div className="topline" role="region" aria-label="Thông tin liên hệ nhanh">
        <div className="container">
          <span>GIA CÔNG TỈ MỈ. KẾT NỐI BỀN VỮNG.</span>
          <div className="top-contact-links">
            <a href={businessProfile.phoneHref}>Gọi {businessProfile.phone}</a>
            <a href={businessProfile.facebook} target="_blank" rel="noopener noreferrer">
              Facebook ↗
            </a>
          </div>
        </div>
      </div>
      <header className="site-header" ref={header}>
        <div className="container header-inner">
          <Brand />
          <nav className="desktop-nav" aria-label="Điều hướng chính">
            {links.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                aria-current={
                  pathname === href || (href !== '/' && pathname.startsWith(`${href}/`))
                    ? 'page'
                    : undefined
                }
              >
                {label}
              </Link>
            ))}
          </nav>
          <Link className="button button-navy header-cta" href="/contact#consultation-form">
            Gửi yêu cầu <ArrowUpRight size={17} />
          </Link>
          <Dialog.Root open={menu} onOpenChange={setMenu}>
            <Dialog.Trigger asChild>
              <button className="icon-button mobile-menu" aria-label="Mở điều hướng">
                <Menu />
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="dialog-overlay" />
              <Dialog.Content className="mobile-nav-dialog">
                <Dialog.Title>Điều hướng</Dialog.Title>
                <Dialog.Description className="sr-only">
                  Các trang của Cơ khí Bùi Xuân Đức
                </Dialog.Description>
                <Dialog.Close className="icon-button dialog-close" aria-label="Đóng điều hướng">
                  <X />
                </Dialog.Close>
                {links.map(([href, label]) => (
                  <Link key={href} href={href} onClick={() => setMenu(false)}>
                    {label}
                    <ArrowUpRight size={22} />
                  </Link>
                ))}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </header>
      <MotionSystem>{children}</MotionSystem>
      <footer className="site-footer">
        <div className="container footer-top">
          <div>
            <Brand />
            <p>
              Giải pháp cơ khí cho những
              <br />
              không gian bạn trân trọng.
            </p>
          </div>
          <div>
            <h3>Khám phá</h3>
            <Link href="/services">Dịch vụ cơ khí</Link>
            <Link href="/projects">Công trình minh họa</Link>
            <Link href="/about">Về Bùi Xuân Đức</Link>
            <Link href="/news">Tin tức & Kiến thức</Link>
            <Link href="/about#workshop-guides">Hướng dẫn tham khảo</Link>
          </div>
          <div>
            <h3>Bắt đầu một cuộc trao đổi</h3>
            <address className="footer-address">{businessProfile.address}</address>
            <a href={businessProfile.phoneHref}>Điện thoại: {businessProfile.phone}</a>
            <a href={businessProfile.facebook} target="_blank" rel="noopener noreferrer">
              Facebook · Mở trong tab mới ↗
            </a>
            <Link className="footer-contact" href="/contact#consultation-form">
              Gửi yêu cầu tư vấn <MoveUpRight size={22} />
            </Link>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© 2026 Cơ khí Bùi Xuân Đức</span>
          <span>Chỉn chu từ chi tiết.</span>
          <Link href="/admin/login">Quản trị</Link>
        </div>
      </footer>
      <ChatWidget />
    </>
  );
}
