import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin-shell';
import { AdminTrash } from '@/components/admin-trash';

export const metadata: Metadata = { title: 'Thùng rác bài viết' };
export default function ArticleTrashPage() {
  return (
    <AdminShell>
      <AdminTrash initialKind="article" />
    </AdminShell>
  );
}
