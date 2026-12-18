import type { ChatMessage, ChatReply, PublicContent } from './types';

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
const topics: [RegExp, RegExp][] = [
  [/\b(?:mai ton|mai dot|bi dot|sua mai)\b/, /\bmai ton\b/],
  [/\b(?:han nhom|cua nhom|khung nhom)\b/, /\bhan nhom\b/],
  [/\b(?:cua cong|cua sat|cong sat|lam cua|lam cong|hang rao)\b/, /\b(?:cua|cong|hang rao)\b/],
  [/\b(?:han sat|khung sat|gia cong sat)\b/, /\bhan sat\b/],
  [/\b(?:la phong|tran nha)\b/, /\b(?:la phong|tran)\b/],
];

function requestedTopic(text: string) {
  const clauses = text.split(/[,.;!?]|\b(?:nhung|toi muon|toi can)\b/).reverse();
  for (const clause of clauses) {
    if (/\b(?:khong can|khong muon|khong phai|bo qua)\b/.test(clause)) continue;
    const topic = topics.find(([pattern]) => pattern.test(clause));
    if (topic) return topic;
  }
}

/** Deterministic mock: published facts only, no provider calls or conversation persistence. */
export function advise(messages: ChatMessage[], services: PublicContent[]): ChatReply {
  const userMessages = messages.filter((message) => message.role === 'user');
  const combined = userMessages.map((message) => message.content).join('\n');
  const latest = normalize(userMessages.at(-1)?.content ?? '');
  const all = normalize(combined);
  const topic = requestedTopic(latest) ?? requestedTopic(all);
  const service =
    topic &&
    services.find((item) => item.kind === 'service' && topic[1].test(normalize(item.title)));
  if (!service)
    return {
      mode: 'mock',
      answer:
        'Tôi chưa xác minh được dịch vụ phù hợp trong danh mục hiện hành. Bạn có thể sử dụng biểu mẫu liên hệ để được tư vấn trực tiếp.',
    };
  const locationMatch = combined.match(
    /(?:tại|ở|khu vực)\s+([^,.\n]+?)(?=\s+(?:vào|thời gian|mong muốn)|[,.\n]|$)/iu,
  );
  const timeframeMatch = combined.match(
    /(?:vào|thời gian mong muốn[: ]*|mong muốn vào)\s*([^,.\n]+)/iu,
  );
  const missing = [
    !locationMatch && 'khu vực thi công',
    !timeframeMatch && 'thời gian mong muốn',
  ].filter(Boolean);
  const question = missing.length
    ? ` Bạn cho biết thêm ${missing.join(' và ')} được không?`
    : ' Bạn có thể kiểm tra và bổ sung nhu cầu tại biểu mẫu liên hệ.';
  const limited = /gia|bao hanh|bao lau|cam ket|chac chan/.test(latest);
  const answer = limited
    ? 'Tôi chưa có căn cứ để báo giá, xác nhận thời gian, bảo hành hoặc cam kết phương án thi công. Cần trao đổi trực tiếp và làm rõ hiện trạng trước khi thống nhất.' +
      question
    : `Nhu cầu của bạn phù hợp với dịch vụ ${service.title}. ${service.summary} Cần làm rõ hiện trạng trước khi xác định phương án thực hiện.${question}`;
  return {
    mode: 'mock',
    answer,
    serviceId: service.id,
    serviceRevision: service.revision,
    handoff: {
      serviceId: service.id,
      serviceRevision: service.revision,
      description: combined.slice(0, 2000),
      ...(locationMatch ? { location: locationMatch[1].trim().slice(0, 160) } : {}),
      ...(timeframeMatch ? { timeframe: timeframeMatch[1].trim().slice(0, 160) } : {}),
    },
  };
}
