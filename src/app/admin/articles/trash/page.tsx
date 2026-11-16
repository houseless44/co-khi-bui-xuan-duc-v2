import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin-shell';
import { AdminArticles } from '@/components/admin-articles';

export const metadata: Metadata = { title: 'Thùng rác bài viết' };
export default function ArticleTrashPage() {
  return <AdminShell><AdminArticles trash /></AdminShell>;
}
