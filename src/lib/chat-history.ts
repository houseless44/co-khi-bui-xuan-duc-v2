import type { ChatMessage } from './types';

/** Keep the initial job discussion and recent turns without storing a transcript server-side. */
export function selectChatHistory(messages: ChatMessage[]): ChatMessage[] {
  const last = messages.length - 1;
  const priorities = [
    ...new Set([
      last,
      ...Array.from({ length: Math.min(6, messages.length) }, (_, i) => i),
      ...Array.from({ length: Math.min(24, messages.length) }, (_, i) => last - i),
    ]),
  ];
  const chosen = new Set<number>();
  for (const index of priorities) {
    if (index < 0 || chosen.size === 24) continue;
    const candidate = [...chosen, index].sort((a, b) => a - b).map((i) => messages[i]);
    if (new TextEncoder().encode(JSON.stringify({ messages: candidate })).length <= 16_384)
      chosen.add(index);
  }
  return [...chosen].sort((a, b) => a - b).map((i) => messages[i]);
}
