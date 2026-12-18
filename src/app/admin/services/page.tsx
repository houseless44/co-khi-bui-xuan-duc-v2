import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin-shell';
import { AdminContent } from '@/components/admin-content';
import { cmsGalleryEnabled } from '@/lib/gallery-runtime';
export const metadata: Metadata = { title: 'CMS dịch vụ' };
export const dynamic = 'force-dynamic';
export default function AdminServices() {
  return (
    <AdminShell>
      <AdminContent kind="service" galleryEnabled={cmsGalleryEnabled()} />
    </AdminShell>
  );
}
