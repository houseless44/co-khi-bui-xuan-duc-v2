import { runtimeMode } from './runtime';
import { AppError } from './errors';

// Set only after the reviewed gallery migration has been applied to this target.
export function cmsGalleryEnabled() {
  return runtimeMode() === 'mock' || process.env.V2_CMS_GALLERY_APPROVED === '1';
}
export function requireGalleryCapability(draft: { gallery?: unknown }) {
  if (draft.gallery !== undefined && !cmsGalleryEnabled())
    throw new AppError(
      'GALLERY_NOT_READY',
      503,
      'Thư viện ảnh đang chờ cập nhật database được phê duyệt.',
    );
}
