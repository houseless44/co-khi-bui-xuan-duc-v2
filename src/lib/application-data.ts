import 'server-only';
import { getStore } from './store';
import { runtimeMode } from './runtime';
import { getDatabaseRuntime } from './database-runtime';
import { contentMutationSchema, requestMutationSchema } from './validation';
import { DomainError } from './domain';
import type { ContentKind, RequestStatus } from './types';

type Context = { token: string; csrfToken: string };
const invalid = () => new DomainError('VALIDATION_ERROR', 422, 'Kiểm tra lại dữ liệu.');
/** Uniform async application boundary. No catch/fallback: live failures propagate. */
export const applicationData = {
  async publicContent(kind: ContentKind) {
    return runtimeMode() === 'mock'
      ? getStore().getPublic(kind)
      : getDatabaseRuntime().dal.publicContent(kind);
  },
  async listContent(token: string, kind: ContentKind, trash: boolean) {
    if (runtimeMode() === 'mock') return getStore().listContent(kind, trash);
    const dal = getDatabaseRuntime().dal;
    const items = [];
    // DAL pages are bounded; collect for the existing non-paginated CMS contract.
    let offset = 0;
    while (true) {
      const page = await dal.listContent(token, kind, trash, 100, offset);
      items.push(...page.items);
      offset += page.items.length;
      if (offset >= page.total) return items;
      if (!page.items.length || offset > 100000) throw invalid();
    }
  },
  async createContent(context: Context, kind: ContentKind, draft: unknown) {
    return runtimeMode() === 'mock'
      ? getStore().createContent(kind, draft)
      : getDatabaseRuntime().dal.createContent(context, kind, draft);
  },
  async mutateContent(context: Context, id: string, input: unknown) {
    if (runtimeMode() === 'mock') return getStore().mutateContent(id, input);
    const value = contentMutationSchema.safeParse(input);
    if (!value.success) throw invalid();
    const dal = getDatabaseRuntime().dal;
    if (value.data.action === 'save')
      return dal.saveContent(context, id, value.data.version, value.data.draft);
    if (value.data.action === 'publish') return dal.publishContent(context, id, value.data.version);
    return dal.transitionContent(context, id, value.data.version, value.data.action);
  },
  async submitContact(input: unknown, key: string) {
    return runtimeMode() === 'mock'
      ? getStore().submitContact(input, key)
      : getDatabaseRuntime().dal.submitContact(input, key);
  },
  async listRequests(token: string, status?: RequestStatus) {
    if (runtimeMode() === 'mock') return getStore().listRequests(status);
    const items = [];
    let offset = 0;
    while (true) {
      const page = await getDatabaseRuntime().dal.listContacts(token, status, 100, offset);
      items.push(...page.items);
      offset += page.items.length;
      if (offset >= page.total) return items;
      if (!page.items.length || offset > 100000) throw invalid();
    }
  },
  async getRequest(token: string, id: string) {
    return runtimeMode() === 'mock'
      ? getStore().getRequest(id)
      : getDatabaseRuntime().dal.getContact(token, id);
  },
  async updateRequest(context: Context, id: string, input: unknown) {
    if (runtimeMode() === 'mock') return getStore().updateRequest(id, input);
    const value = requestMutationSchema.safeParse(input);
    if (!value.success) throw invalid();
    return getDatabaseRuntime().dal.updateContact(
      context,
      id,
      value.data.version,
      value.data.status,
    );
  },
};
