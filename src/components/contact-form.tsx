'use client';
import { Button } from '@/components/ui/button';
import { useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import type { ContactInput, PublicContent } from '@/lib/types';
import { contactInputSchema } from '@/lib/validation';
import { useContactHandoff } from './providers';

const blank: ContactInput = {
  name: '',
  phone: '',
  serviceId: '',
  serviceRevision: 0,
  description: '',
  location: '',
  timeframe: '',
};
export function ContactForm({ services }: { services: PublicContent[] }) {
  const { prefill, setPrefill } = useContactHandoff();
  const [appliedPrefill, setAppliedPrefill] = useState(prefill);
  const [data, setData] = useState<ContactInput>({ ...blank, ...prefill });
  const [available, setAvailable] = useState(services);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState('');
  const [changed, setChanged] = useState<PublicContent | null>(null);
  const key = useRef('');
  const fingerprint = useRef('');
  const statusRef = useRef<HTMLDivElement>(null);
  if (prefill !== appliedPrefill) {
    setAppliedPrefill(prefill);
    setData((current) => ({ ...current, ...prefill }));
  }
  const update = (name: keyof ContactInput, value: string | number) => {
    setData((current) => ({ ...current, [name]: value }));
    setFields((current) => ({ ...current, [name]: '' }));
  };
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || changed) return;
    setError('');
    setReceipt('');
    const checked = contactInputSchema.safeParse(data);
    const next: Record<string, string> = {};
    if (!checked.success) {
      for (const issue of checked.error.issues) {
        const field = String(issue.path[0] ?? '');
        next[field === 'serviceRevision' ? 'serviceId' : field] = issue.message;
      }
    }
    setFields(next);
    if (Object.keys(next).length) {
      window.setTimeout(
        () => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
        0,
      );
      return;
    }
    const body = JSON.stringify(checked.success ? checked.data : data);
    if (fingerprint.current !== body) {
      key.current = crypto.randomUUID();
      fingerprint.current = body;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/contact-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key.current },
        body,
      });
      const result = await response.json();
      if (!response.ok) {
        if (result.error?.code === 'SERVICE_CHANGED' && result.service) {
          setChanged(result.service);
          setError('Thông tin dịch vụ đã thay đổi. Vui lòng kiểm tra bản mới trước khi gửi lại.');
        } else {
          setError(result.error?.message ?? 'Chưa gửi được yêu cầu. Vui lòng thử lại.');
          setFields(result.error?.fields ?? {});
        }
        return;
      }
      setReceipt(result.receipt ?? result.data?.receipt ?? 'Đã tiếp nhận');
      setPrefill({});
      setData(blank);
      key.current = '';
      fingerprint.current = '';
      window.setTimeout(() => statusRef.current?.focus(), 0);
    } catch {
      setError(
        'Chưa xác định được kết quả gửi do kết nối gián đoạn. Thử lại cùng nội dung để kiểm tra an toàn, không tạo yêu cầu trùng.',
      );
    } finally {
      setBusy(false);
    }
  }
  function acceptRevision() {
    if (!changed) return;
    setAvailable((items) => [...items.filter((s) => s.id !== changed.id), changed]);
    setData((current) => ({
      ...current,
      serviceId: changed.id,
      serviceRevision: changed.revision,
    }));
    setChanged(null);
    setError('');
    key.current = '';
    fingerprint.current = '';
  }
  const field = (name: keyof ContactInput) => ({
    id: name,
    name,
    value: data[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      update(name, e.target.value),
    'aria-invalid': !!fields[name],
    'aria-describedby': fields[name] ? `${name}-error` : undefined,
  });
  return (
    <form className="contact-form" onSubmit={submit} noValidate>
      {receipt && (
        <div className="notice" tabIndex={-1} ref={statusRef} role="status">
          <CheckCircle2 size={21} />
          <strong> Yêu cầu đã được tiếp nhận.</strong>
          <br />
          Mã tiếp nhận: {receipt}. Cảm ơn bạn đã chia sẻ nhu cầu.
        </div>
      )}
      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}
      {changed && (
        <div className="notice info">
          <strong>
            {changed.title} — phiên bản {changed.revision}
          </strong>
          <p>{changed.summary}</p>
          <Button type="button" variant="outline" onClick={acceptRevision}>
            Đã kiểm tra, sử dụng bản mới
          </Button>
        </div>
      )}
      <div className="form-grid">
        <div className="field">
          <label htmlFor="name">Họ và tên *</label>
          <input
            {...field('name')}
            autoComplete="name"
            maxLength={120}
            required
            placeholder="Tên của bạn"
          />
          {fields.name && (
            <span className="field-error" id="name-error">
              {fields.name}
            </span>
          )}
        </div>
        <div className="field">
          <label htmlFor="phone">Số điện thoại *</label>
          <input
            {...field('phone')}
            type="tel"
            autoComplete="tel"
            maxLength={40}
            required
            placeholder="Số điện thoại liên hệ"
          />
          {fields.phone && (
            <span className="field-error" id="phone-error">
              {fields.phone}
            </span>
          )}
        </div>
        <div className="field full">
          <label htmlFor="serviceId">Dịch vụ quan tâm *</label>
          <select
            id="serviceId"
            name="serviceId"
            value={data.serviceId}
            required
            aria-invalid={!!fields.serviceId}
            aria-describedby={fields.serviceId ? 'serviceId-error' : undefined}
            onChange={(e) => {
              const item = available.find((s) => s.id === e.target.value);
              setData((current) => ({
                ...current,
                serviceId: e.target.value,
                serviceRevision: item?.revision ?? 0,
              }));
              setFields((current) => ({ ...current, serviceId: '' }));
            }}
          >
            <option value="">Chọn dịch vụ phù hợp</option>
            {available.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          {fields.serviceId && (
            <span className="field-error" id="serviceId-error">
              {fields.serviceId}
            </span>
          )}
        </div>
        <div className="field full">
          <label htmlFor="description">Mô tả yêu cầu *</label>
          <textarea
            {...field('description')}
            required
            maxLength={2000}
            rows={5}
            placeholder="Bạn cần làm hạng mục gì? Hiện trạng và mong muốn của bạn như thế nào?"
          />
          {fields.description && (
            <span className="field-error" id="description-error">
              {fields.description}
            </span>
          )}
        </div>
        <div className="field">
          <label htmlFor="location">
            Khu vực thi công <span>— tùy chọn</span>
          </label>
          <input {...field('location')} maxLength={160} placeholder="Quận/huyện, tỉnh/thành" />
          {fields.location && (
            <span className="field-error" id="location-error">
              {fields.location}
            </span>
          )}
        </div>
        <div className="field">
          <label htmlFor="timeframe">
            Thời gian mong muốn <span>— tùy chọn</span>
          </label>
          <input {...field('timeframe')} maxLength={160} placeholder="Ví dụ: trong tháng tới" />
          {fields.timeframe && (
            <span className="field-error" id="timeframe-error">
              {fields.timeframe}
            </span>
          )}
        </div>
      </div>
      <div className="form-actions">
        <p>
          Bạn chủ động kiểm tra và gửi thông tin. Thời gian mong muốn chưa phải lịch thi công được
          xác nhận.
        </p>
        <Button disabled={busy || !!changed} variant="default" type="submit">
          {busy ? 'Đang gửi…' : 'Gửi yêu cầu tư vấn'}
          <ArrowUpRight size={18} />
        </Button>
      </div>
    </form>
  );
}
