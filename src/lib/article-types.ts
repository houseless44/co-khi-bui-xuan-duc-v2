import type { Visibility, ContentSection } from './types';

export const ARTICLE_TOPICS = {
  welding: 'Hàn nhôm & hàn sắt',
  roofing: 'Mái tôn & mái che',
  gates: 'Cửa, cổng & hàng rào',
  ceilings: 'Trần la phông',
  preparation: 'Chuẩn bị thi công',
  workshop: 'Hoạt động cơ sở',
} as const;
export type ArticleTopic = keyof typeof ARTICLE_TOPICS;
export interface ArticleSource {
  title: string;
  url: string;
}
export interface ArticleDraft {
  gallery?: import('./gallery').GalleryImage[];
  title: string;
  slug: string;
  summary: string;
  topic: ArticleTopic;
  image: string;
  imageAlt: string;
  imageCredit: string;
  sections: ContentSection[];
  sources: ArticleSource[];
  seoTitle: string;
  seoDescription: string;
  relatedServiceIds: string[];
  /** Admin-only notes, never projected into public responses. */
  activityEvidence: string;
  activityVerified: boolean;
}
export interface PublicArticle extends Omit<ArticleDraft, 'activityEvidence' | 'activityVerified'> {
  id: string;
  revision: number;
  /** First publication, retained across subsequent edits and restore. */
  publishedAt: string;
  /** Last publication; saving a draft does not change this date. */
  updatedAt: string;
}
export interface ArticleRecord {
  id: string;
  draft: ArticleDraft;
  published: PublicArticle | null;
  visibility: Visibility;
  deletedAt: string | null;
  version: number;
  lastRevision: number;
  firstPublishedAt: string | null;
  updatedAt: string;
}
export interface ArticleQuery {
  q: string;
  topic: ArticleTopic | '';
  page: number;
}
export interface ArticlePage {
  items: PublicArticle[];
  total: number;
  page: number;
  pageSize: number;
  topics: { slug: ArticleTopic; title: string; count: number }[];
}
export type ArticleMutation =
  | { action: 'save'; version: number; draft: ArticleDraft }
  | { action: 'publish' | 'hide' | 'trash' | 'restore'; version: number };
