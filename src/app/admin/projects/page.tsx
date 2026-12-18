import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin-shell';
import { AdminContent } from '@/components/admin-content';
import { cmsGalleryEnabled } from '@/lib/gallery-runtime';
export const metadata: Metadata = { title: 'CMS công trình' };
export const dynamic = 'force-dynamic';
export default function AdminProjects() {
  return (
    <AdminShell>
      <AdminContent kind="project" galleryEnabled={cmsGalleryEnabled()} />
    </AdminShell>
  );
}
