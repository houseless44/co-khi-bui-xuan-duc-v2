import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin-shell';
import { AdminContent } from '@/components/admin-content';
export const metadata: Metadata = { title: 'CMS công trình' };
export default function AdminProjects() {
  return (
    <AdminShell>
      <AdminContent kind="project" />
    </AdminShell>
  );
}
