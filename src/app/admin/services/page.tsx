import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin-shell';
import { AdminContent } from '@/components/admin-content';
export const metadata: Metadata = { title: 'CMS dịch vụ' };
export default function AdminServices() {
  return (
    <AdminShell>
      <AdminContent kind="service" />
    </AdminShell>
  );
}
