import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin-shell';
import { AdminRequestDetail } from '@/components/admin-requests';
export const metadata: Metadata = { title: 'Chi tiết yêu cầu liên hệ' };
export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AdminShell>
      <AdminRequestDetail id={id} />
    </AdminShell>
  );
}
