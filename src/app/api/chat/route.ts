import { z } from 'zod';
import { serverChat } from '@/lib/server-chat';
import { DomainError } from '@/lib/domain';
import { applicationData } from '@/lib/application-data';
import { handle, readJson } from '@/lib/http';
import { assertRequestOrigin } from '@/lib/runtime';
import { withHostedAdmission } from '@/lib/hosted-admission';
const input = z
  .object({
    messages: z
      .array(
        z.discriminatedUnion('role', [
          z
            .object({ role: z.literal('user'), content: z.string().trim().min(1).max(1000) })
            .strict(),
          z
            .object({ role: z.literal('assistant'), content: z.string().trim().min(1).max(1200) })
            .strict(),
        ]),
      )
      .min(1)
      .max(24),
  })
  .strict();
export async function POST(request: Request) {
  return handle(async () => {
    assertRequestOrigin(request);
    return withHostedAdmission('chat', async () => {
      const parsed = input.safeParse(await readJson(request));
      if (!parsed.success || parsed.data.messages.at(-1)?.role !== 'user')
        throw new DomainError('VALIDATION_ERROR', 422, 'Nội dung hội thoại không hợp lệ.');
      return {
        data: await serverChat(
          parsed.data.messages,
          await applicationData.publicContent('service'),
        ),
      };
    });
  });
}
