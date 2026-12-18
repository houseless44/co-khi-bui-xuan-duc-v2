import type { Metadata } from 'next';
import { AdminLogin } from '@/components/admin-login';
export const metadata: Metadata = { title: 'Đăng nhập quản trị' };
export default function LoginPage() {
  return <AdminLogin />;
}
