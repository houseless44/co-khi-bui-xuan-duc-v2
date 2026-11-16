'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { Inbox, Layers3, Images, Trash2, ArrowUpRight, LogOut, Newspaper } from 'lucide-react';
import { Brand } from './site-shell';
type AdminSession = { csrfToken: string; reload: () => Promise<void> };
const AdminContext = createContext<AdminSession>({ csrfToken: '', reload: async () => {} });
export const useAdminSession = () => useContext(AdminContext);
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const load = useCallback(
    (signal?: AbortSignal) =>
      fetch('/api/admin/session', { cache: 'no-store', signal })
        .then(async (response) => {
          const result = await response.json();
          if (signal?.aborted) return;
          if (!result.authenticated) {
            setToken('');
            router.replace('/admin/login');
            return;
          }
          setError('');
          setToken(result.csrfToken);
        })
        .catch(() => {
          if (!signal?.aborted) setError('Không xác minh được phiên quản trị. Vui lòng thử lại.');
        })
        .finally(() => {
          if (!signal?.aborted) setBusy(false);
        }),
    [router],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  async function logout() {
    try {
      const response = await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { 'x-csrf-token': token },
      });
      if (!response.ok) throw new Error();
      setToken('');
      router.replace('/admin/login');
      router.refresh();
    } catch {
      setError('Chưa đăng xuất được. Vui lòng thử lại.');
    }
  }
  if (busy || !token)
    return (
      <main className="container page-content" role="status">
        {error ? (
          <div className="notice error">
            {error}
            <button className="button button-outline" onClick={() => void load()}>
              Thử lại
            </button>
          </div>
        ) : (
          'Đang xác minh phiên quản trị…'
        )}
      </main>
    );
  const links = [
    ['/admin/requests', 'Yêu cầu liên hệ', Inbox],
    ['/admin/services', 'Dịch vụ', Layers3],
    ['/admin/projects', 'Công trình', Images],
    ['/admin/articles', 'Bài viết', Newspaper],
    ['/admin/trash', 'Thùng rác', Trash2],
  ] as const;
  return (
    <AdminContext.Provider value={{ csrfToken: token, reload: load }}>
      <a href="#admin-content" className="skip-link">
        Đến nội dung quản trị
      </a>
      <div className="admin-layout">
        <aside className="admin-sidebar">
          <Brand />
          <p>QUẢN TRỊ NỘI DUNG</p>
          <nav aria-label="Điều hướng quản trị">
            {links.map(([href, label, Icon]) => (
              <Link
                href={href}
                key={href}
                aria-current={pathname.startsWith(href) ? 'page' : undefined}
              >
                <Icon size={18} />
                {label}
              </Link>
            ))}
          </nav>
          <div className="admin-sidebar-bottom">
            <Link href="/">
              Xem website <ArrowUpRight size={13} />
            </Link>
            <button onClick={() => void logout()}>
              <LogOut size={13} /> Đăng xuất
            </button>
          </div>
        </aside>
        <main className="admin-main" id="admin-content">
          <div className="admin-topbar">
            <span>KHÔNG GIAN QUẢN TRỊ</span>
            <span>Phiên local · Dữ liệu thử nghiệm</span>
            <button className="admin-logout-mobile" onClick={() => void logout()}>
              Đăng xuất
            </button>
          </div>
          {error && (
            <div role="alert" className="notice error">
              {error}
            </div>
          )}
          {children}
        </main>
      </div>
    </AdminContext.Provider>
  );
}
