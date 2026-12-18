'use client';

import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Upload } from 'lucide-react';
import { useAdminSession } from './admin-shell';

export function MediaUpload({
  onUploaded,
  onUploadingChange,
}: {
  onUploaded: (url: string) => void;
  onUploadingChange?: (active: boolean) => void;
}) {
  const id = useId();
  const { csrfToken, reload } = useAdminSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [uploadedName, setUploadedName] = useState('');
  const callback = useRef(onUploaded);
  const pendingCallback = useRef(onUploadingChange);
  const mounted = useRef(false);
  useEffect(() => {
    callback.current = onUploaded;
    pendingCallback.current = onUploadingChange;
  }, [onUploaded, onUploadingChange]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || busy) return;
    setError('');
    setNotice('');
    setUploadedName('');
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setError('Chọn ảnh JPEG, PNG hoặc WebP không quá 2 MiB.');
      event.target.value = '';
      return;
    }
    setBusy(true);
    pendingCallback.current?.(true);
    const form = new FormData();
    form.append('file', file);
    try {
      const response = await fetch('/api/admin/media', {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        body: form,
      });
      const body = await response.json();
      if (!mounted.current) return;
      if (!response.ok) {
        if (response.status === 401) await reload();
        throw new Error(body.error?.message ?? 'Chưa tải được ảnh.');
      }
      if (typeof body.data?.url !== 'string')
        throw new Error('Chưa xác minh được kết quả tải ảnh.');
      callback.current(body.data.url);
      setUploadedName(file.name);
      setNotice('Hãy lưu bản làm việc rồi xuất bản để sử dụng ảnh trên website.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Tải ảnh không thành công.');
    } finally {
      setBusy(false);
      pendingCallback.current?.(false);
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
        onClick={(event) => {
          event.currentTarget.value = '';
        }}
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
      {uploadedName && <p role="status">Đã tải: {uploadedName}</p>}
    </div>
  );
}
