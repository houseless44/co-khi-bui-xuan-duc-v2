import 'server-only';
import { resolve } from 'node:path';
import { advise } from './chat';
import { createOpenAiAdvisor } from './openai-advisor';
import { SqliteAiBudget } from './ai-durable-budget';
import { applicationData } from './application-data';
import { runtimeMode } from './runtime';
import type { ChatMessage, PublicContent } from './types';

export async function serverChat(messages: ChatMessage[], services: PublicContent[]) {
  if (runtimeMode() === 'mock') return advise(messages, services);
  return createOpenAiAdvisor({
    enabled:
      process.env.V2_OPENAI_ENABLED === '1' &&
      !process.env.RENDER &&
      !process.env.V2_HOSTED_APPROVED,
    key: process.env.OPENAI_API_KEY ?? '',
    fetcher: fetch,
    budget: () => new SqliteAiBudget(resolve('.local/ai-budget.sqlite')),
    loadServices: () => applicationData.publicContent('service'),
  })(messages, services);
}
