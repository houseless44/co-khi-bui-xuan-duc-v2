import { expect, it } from 'vitest';
import { selectChatHistory } from '../../src/lib/chat-history';
import type { ChatMessage } from '../../src/lib/types';

it('keeps the initial chosen job and previous assistant questions beyond the old twelve-message window', () => {
  const messages: ChatMessage[] = [
    { role: 'user', content: 'Tôi cần làm mái che tại Cồn Tiên.' },
    { role: 'assistant', content: 'Mái che rộng khoảng bao nhiêu?' },
    ...Array.from({ length: 35 }, (_, i): ChatMessage => ({
      role: i % 2 ? 'assistant' : 'user',
      content: 'Trao đổi ' + i,
    })),
    { role: 'user', content: 'Tôi đã chọn mái che rồi.' },
  ];
  const history = selectChatHistory(messages);
  expect(history).toHaveLength(24);
  expect(history.slice(0, 2)).toEqual(messages.slice(0, 2));
  expect(history.at(-1)).toEqual(messages.at(-1));
});
it('bounds the UTF-8 request size while preserving the latest user turn', () => {
  const messages: ChatMessage[] = Array.from({ length: 40 }, (_, i) => ({
    role: i % 2 ? 'assistant' : 'user',
    content: 'ấ'.repeat(1000),
  }));
  messages.push({ role: 'user', content: 'Hà Nội có nhận không?' });
  const history = selectChatHistory(messages);
  expect(
    new TextEncoder().encode(JSON.stringify({ messages: history })).length,
  ).toBeLessThanOrEqual(16_384);
  expect(history.at(-1)).toEqual(messages.at(-1));
});
