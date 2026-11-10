import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin-shell';
import { AdminRequests } from '@/components/admin-requests';
export const metadata: Metadata = { title: 'Quản lý yêu cầu liên hệ' };
export default function RequestsPage() {
  return (
    <AdminShell>
      <AdminRequests />
    </AdminShell>
  );
}
