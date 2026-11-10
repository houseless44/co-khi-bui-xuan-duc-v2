import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';
import { SiteShell } from '@/components/site-shell';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: {
    default: 'Cơ khí Bùi Xuân Đức | Gia công & thi công',
    template: '%s | Cơ khí Bùi Xuân Đức',
  },
  description:
    'Tìm hiểu dịch vụ hàn nhôm, hàn sắt, mái tôn, trần la phông, cửa cổng và hàng rào. Trao đổi nhu cầu và gửi yêu cầu tư vấn.',
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <Providers>
          <SiteShell>{children}</SiteShell>
        </Providers>
      </body>
    </html>
  );
}
