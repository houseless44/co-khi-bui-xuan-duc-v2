import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin-shell';
import { AdminArticles } from '@/components/admin-articles';

export const metadata: Metadata = { title: 'CMS bài viết' };
export default function AdminArticlesPage() {
  return <AdminShell><AdminArticles /></AdminShell>;
}
