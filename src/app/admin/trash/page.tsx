import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin-shell';
import { AdminTrash } from '@/components/admin-trash';
export const metadata: Metadata = { title: 'Thùng rác CMS' };
export default function Trash() {
  return (
    <AdminShell>
      <AdminTrash />
    </AdminShell>
  );
}
