import { z } from 'zod';
import { advise } from '@/lib/chat';
import { DomainError } from '@/lib/domain';
import { applicationData } from '@/lib/application-data';
import { handle, readJson } from '@/lib/http';
import { assertRequestOrigin } from '@/lib/runtime';
import { withHostedAdmission } from '@/lib/hosted-admission';
const input = z
  .object({
    messages: z
      .array(
        z
          .object({
            role: z.enum(['user', 'assistant']),
            content: z.string().trim().min(1).max(1000),
          })
          .strict(),
      )
      .min(1)
      .max(12),
  })
  .strict();
export async function POST(request: Request) {
  return handle(async () => {
    assertRequestOrigin(request);
    return withHostedAdmission('chat', async () => {
      const parsed = input.safeParse(await readJson(request));
      if (!parsed.success || parsed.data.messages.at(-1)?.role !== 'user')
        throw new DomainError('VALIDATION_ERROR', 422, 'Nội dung hội thoại không hợp lệ.');
      return { data: advise(parsed.data.messages, await applicationData.publicContent('service')) };
    });
  });
}
