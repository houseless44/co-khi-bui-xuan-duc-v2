import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin-shell';
import { AdminArticles } from '@/components/admin-articles';
import { cmsGalleryEnabled } from '@/lib/gallery-runtime';

export const metadata: Metadata = { title: 'CMS bài viết' };
export const dynamic = 'force-dynamic';
export default function AdminArticlesPage() {
  return (
    <AdminShell>
      <AdminArticles galleryEnabled={cmsGalleryEnabled()} />
    </AdminShell>
  );
}
