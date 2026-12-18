import 'server-only';
import { applicationData } from './application-data';
import { connection } from 'next/server';
import { contentDraftSchema } from './validation';

export async function getPublicServices() {
  await connection();
  return applicationData.publicContent('service');
}
export async function getPublicProjects() {
  await connection();
  return applicationData.publicContent('project');
}
export async function getPublicServiceBySlug(slug: string) {
  if (!contentDraftSchema.shape.slug.safeParse(slug).success) return null;
  return (await getPublicServices()).find((item) => item.slug === slug) ?? null;
}
