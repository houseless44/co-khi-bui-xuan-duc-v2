import 'server-only';
import { getStore } from './store';
import { contentDraftSchema } from './validation';

export async function getPublicServices() {
  return getStore().getPublic('service');
}
export async function getPublicProjects() {
  return getStore().getPublic('project');
}
export async function getPublicServiceBySlug(slug: string) {
  if (!contentDraftSchema.shape.slug.safeParse(slug).success) return null;
  return getStore().getPublicBySlug('service', slug);
}
