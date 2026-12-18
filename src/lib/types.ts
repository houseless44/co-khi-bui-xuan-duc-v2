export type ContentKind = 'service' | 'project';
export type Visibility = 'draft' | 'published' | 'hidden';
export type RequestStatus = 'new' | 'contacted' | 'in_progress' | 'completed' | 'cancelled';

export const REQUEST_STATUSES: Record<RequestStatus, string> = {
  new: 'Mới',
  contacted: 'Đã liên hệ',
  in_progress: 'Đang xử lý',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
};

export interface ContentSection {
  heading: string;
  body: string;
}
export interface FaqItem {
  question: string;
  answer: string;
}

export interface ContentDraft {
  gallery?: import('./gallery').GalleryImage[];
  title: string;
  slug: string;
  summary: string;
  description: string;
  category: string;
  image: string;
  scope: string[];
  sections?: ContentSection[];
  faqs?: FaqItem[];
}

export interface PublicContent extends ContentDraft {
  id: string;
  kind: ContentKind;
  revision: number;
  publishedAt: string;
}

export interface ContentRecord {
  id: string;
  kind: ContentKind;
  draft: ContentDraft;
  published: PublicContent | null;
  visibility: Visibility;
  deletedAt: string | null;
  version: number;
  updatedAt: string;
}

export interface ContactInput {
  name: string;
  phone: string;
  serviceId: string;
  serviceRevision: number;
  description: string;
  location: string;
  timeframe: string;
}

export interface ContactPrefill {
  serviceId?: string;
  serviceRevision?: number;
  description?: string;
  location?: string;
  timeframe?: string;
}

export interface ContactRequest extends ContactInput {
  id: string;
  receipt: string;
  status: RequestStatus;
  version: number;
  createdAt: string;
  serviceSnapshot: { id: string; title: string; slug: string; revision: number; summary: string };
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}
export interface ChatReply {
  answer: string;
  mode: 'mock' | 'openai' | 'fallback';
  serviceId?: string;
  serviceRevision?: number;
  handoff?: ContactPrefill;
}

export interface ApiErrorBody {
  error: { code: string; message: string; fields?: Record<string, string> };
}
