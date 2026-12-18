'use client';
import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, MessageSquare, Send, X } from 'lucide-react';
import type { ChatMessage, ChatReply, ContactPrefill } from '@/lib/types';
import { selectChatHistory } from '@/lib/chat-history';
import { useContactHandoff } from './providers';

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Chào bạn! Bạn đang cần gia công hoặc thi công hạng mục gì? Tôi có thể giúp tìm dịch vụ phù hợp và chuẩn bị yêu cầu tư vấn.',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [providerMode, setProviderMode] = useState<ChatReply['mode'] | null>(null);
  const [handoff, setHandoff] = useState<ContactPrefill | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const { setPrefill } = useContactHandoff();
  const router = useRouter();
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, busy]);
  async function send(value: string) {
    if (!value.trim() || busy) return;
    const next: ChatMessage[] = [...messages, { role: 'user', content: value.trim() }];
    setMessages(next);
    setInput('');
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: selectChatHistory(next) }),
        signal: AbortSignal.timeout(30_000),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? 'Trợ lý hiện không khả dụng.');
      const reply: ChatReply = body.data;
      if (
        !reply ||
        typeof reply.answer !== 'string' ||
        !reply.answer.trim() ||
        !['mock', 'openai', 'fallback'].includes(reply.mode)
      )
        throw new Error('Invalid assistant response.');
      setMessages((current) => [...current, { role: 'assistant', content: reply.answer }]);
      setProviderMode(reply.mode);
      setHandoff(reply.handoff ?? null);
    } catch (err) {
      setHandoff(null);
      setProviderMode(null);
      setError(
        err instanceof Error && !['TimeoutError', 'TypeError', 'AbortError'].includes(err.name)
          ? err.message
          : 'Chưa nhận được phản hồi từ trợ lý. Bạn thử gửi lại sau hoặc dùng biểu mẫu liên hệ.',
      );
    } finally {
      setBusy(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void send(input);
  }
  function contact() {
    if (handoff) setPrefill(handoff);
    setOpen(false);
    router.push('/contact');
  }
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button className="chat-launcher" aria-label="Tư vấn hạng mục Cùng làm rõ điều bạn cần">
          <MessageSquare size={22} />
          <span>
            Tư vấn hạng mục <small>Cùng làm rõ điều bạn cần</small>
          </span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="chat-dialog">
          <header className="chat-header">
            <MessageSquare size={23} />
            <div>
              <Dialog.Title>Trợ lý dịch vụ</Dialog.Title>
              <Dialog.Description>Cơ khí Bùi Xuân Đức</Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button className="icon-button" aria-label="Đóng trợ lý">
                <X size={18} />
              </button>
            </Dialog.Close>
          </header>
          <div
            className="chat-messages"
            role="log"
            aria-label="Nội dung hội thoại"
            aria-live="polite"
          >
            {messages.map((m, i) => (
              <div key={i} className={`chat-message ${m.role}`}>
                <strong>{m.role === 'assistant' ? 'TRỢ LÝ DỊCH VỤ' : 'BẠN'}</strong>
                {m.content}
              </div>
            ))}
            {messages.length === 1 && (
              <button
                className="chat-quick"
                disabled={busy}
                onClick={() => void send('Nhà tôi bị dột mái tôn, tôi muốn sửa lại.')}
              >
                Nhà tôi bị dột mái tôn, tôi muốn sửa lại.
              </button>
            )}
            {busy && (
              <p className="note" role="status">
                Đang chuẩn bị câu trả lời…
              </p>
            )}
            {error && (
              <div className="notice error" role="alert">
                {error} Bạn vẫn có thể gửi biểu mẫu liên hệ.
              </div>
            )}
            <div ref={end} />
          </div>
          {providerMode && (
            <p
              className="chat-provider-status note"
              role="status"
              style={{ padding: '0 16px', margin: '0 0 8px' }}
            >
              {providerMode === 'openai'
                ? 'AI đang hoạt động'
                : providerMode === 'fallback'
                  ? 'AI tạm thời không khả dụng; đang dùng tư vấn dự phòng.'
                  : 'Đang dùng tư vấn mô phỏng.'}
            </p>
          )}
          {(handoff || error || providerMode === 'fallback') && (
            <button onClick={contact} className="button button-gold chat-handoff">
              {handoff ? 'Kiểm tra thông tin tại biểu mẫu' : 'Mở biểu mẫu liên hệ'}
              <ArrowUpRight size={17} />
            </button>
          )}
          <form className="chat-compose" onSubmit={submit}>
            <label htmlFor="chat-input" className="sr-only">
              Mô tả nhu cầu của bạn
            </label>
            <textarea
              id="chat-input"
              rows={2}
              value={input}
              maxLength={1000}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void send(input);
                }
              }}
              aria-describedby="chat-input-help"
              placeholder="Bạn cần hỗ trợ hạng mục nào?"
            />
            <button
              type="submit"
              className="icon-button"
              disabled={busy || !input.trim()}
              aria-label="Gửi tin nhắn"
            >
              <Send size={18} />
            </button>
          </form>
          <p className="chat-disclaimer" id="chat-input-help">
            Enter để gửi · Shift+Enter để xuống dòng. Không nhập thông tin nhạy cảm. Phương án và
            chi phí cần được tư vấn trực tiếp.
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
