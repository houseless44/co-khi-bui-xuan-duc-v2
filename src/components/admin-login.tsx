'use client';
import { Button } from '@/components/ui/button';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { Brand } from './site-shell';
export function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error?.message ?? 'Thông tin đăng nhập không hợp lệ.');
        return;
      }
      setPassword('');
      router.replace('/admin/requests');
      router.refresh();
    } catch {
      setError('Chưa kết nối được hệ thống. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-page">
      <section className="login-art">
        <Brand />
        <div>
          <span className="eyebrow">KHÔNG GIAN QUẢN TRỊ</span>
          <h1>
            Chỉn chu nội dung.
            <br />
            Rõ ràng kết nối.
          </h1>
          <p>Quản lý dịch vụ, công trình và nhu cầu của khách hàng.</p>
        </div>
        <p>CƠ KHÍ BÙI XUÂN ĐỨC</p>
      </section>
      <div className="login-form-wrap">
        <form className="login-form" onSubmit={submit}>
          <span className="eyebrow">DÀNH CHO QUẢN TRỊ VIÊN</span>
          <h2>Chào mừng trở lại.</h2>
          <p>Sử dụng tài khoản được chỉ định để tiếp tục.</p>
          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}
          <div className="field">
            <label htmlFor="admin-email">Email quản trị</label>
            <input
              type="email"
              id="admin-email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="admin-password">Mật khẩu</label>
            <input
              type="password"
              id="admin-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          <Button variant="default" disabled={busy}>
            {busy ? 'Đang xác thực…' : 'Đăng nhập'}
            <ArrowUpRight size={17} />
          </Button>
          <p className="note">
            Môi trường local sử dụng tài khoản thử nghiệm được cấu hình riêng. Không có đăng ký công
            khai.
          </p>
          <Link className="login-back" href="/">
            <ArrowLeft size={13} /> Trở về website
          </Link>
        </form>
      </div>
    </main>
  );
}
