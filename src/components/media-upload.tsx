'use client';

import { useId, useState, type ChangeEvent } from 'react';
import { Upload } from 'lucide-react';
import { useAdminSession } from './admin-shell';

export function MediaUpload({ onUploaded }: { onUploaded: (url: string) => void }) {
  const id = useId();
  const { csrfToken, reload } = useAdminSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || busy) return;
    setError('');
    setNotice('');
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setError('Chọn ảnh JPEG, PNG hoặc WebP không quá 2 MiB.');
      event.target.value = '';
      return;
    }
    setBusy(true);
    const form = new FormData();
    form.append('file', file);
    try {
      const response = await fetch('/api/admin/media', {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        body: form,
      });
      const body = await response.json();
      if (!response.ok) {
        if (response.status === 401) await reload();
        throw new Error(body.error?.message ?? 'Chưa tải được ảnh.');
      }
      if (typeof body.data?.url !== 'string')
        throw new Error('Chưa xác minh được kết quả tải ảnh.');
      onUploaded(body.data.url);
      setNotice('Đã tải ảnh vào vùng riêng local. Hãy lưu bản làm việc; ảnh chưa tự công khai.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Tải ảnh không thành công.');
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  }

  return (
    <div className="media-upload">
      <label htmlFor={id}>
        <Upload size={15} /> Tải ảnh minh họa
      </label>
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        onChange={(event) => void upload(event)}
      />
      <p className="note">JPEG, PNG, WebP · tối đa 2 MiB. Chỉ dùng ảnh có quyền sử dụng phù hợp.</p>
      {busy && (
        <p className="note" role="status">
          Đang kiểm tra và tải ảnh…
        </p>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="note" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}
