import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin-shell';
import { AdminTrash } from '@/components/admin-trash';
export const metadata: Metadata = { title: 'Thùng rác CMS' };
export default async function Trash({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string | string[] }>;
}) {
  const { kind } = await searchParams;
  const initialKind = kind === 'article' || kind === 'project' ? kind : 'service';
  return (
    <AdminShell>
      <AdminTrash key={initialKind} initialKind={initialKind} />
    </AdminShell>
  );
}
