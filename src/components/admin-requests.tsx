'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import type { ContactRequest, RequestStatus } from '@/lib/types';
import { REQUEST_STATUSES } from '@/lib/types';
import { useAdminSession } from './admin-shell';
const date = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(value));
export function AdminRequests() {
  const [status, setStatus] = useState('');
  const [records, setRecords] = useState<ContactRequest[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const { reload } = useAdminSession();
  const load = useCallback(
    (signal?: AbortSignal) =>
      fetch(`/api/admin/requests${status ? `?status=${status}` : ''}`, {
        cache: 'no-store',
        signal,
      })
        .then(async (response) => {
          const result = await response.json();
          if (signal?.aborted) return;
          if (!response.ok) {
            if (response.status === 401) await reload();
            throw new Error(result.error?.message ?? 'Không tải được yêu cầu.');
          }
          setError('');
          setRecords(result.data);
        })
        .catch((err) => {
          if (!signal?.aborted) setError(err instanceof Error ? err.message : 'Kết nối gián đoạn.');
        })
        .finally(() => {
          if (!signal?.aborted) setBusy(false);
        }),
    [status, reload],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  return (
    <>
      <div className="admin-heading">
        <div>
          <span className="eyebrow">TIẾP NHẬN & KẾT NỐI</span>
          <h1>Yêu cầu liên hệ</h1>
          <p>Theo dõi nhu cầu và cập nhật tiến trình xử lý yêu cầu tư vấn.</p>
        </div>
      </div>
      <div className="admin-panel">
        <div className="field" style={{ maxWidth: 240, marginBottom: 25 }}>
          <label htmlFor="request-filter">Lọc theo trạng thái</label>
          <select id="request-filter" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(REQUEST_STATUSES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {error && (
          <div className="notice error" role="alert">
            {error}
            <button className="button button-outline" onClick={() => void load()}>
              Thử lại
            </button>
          </div>
        )}
        {busy ? (
          <p role="status">Đang tải yêu cầu…</p>
        ) : records.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Khách hàng</th>
                  <th>Dịch vụ</th>
                  <th>Thời gian gửi</th>
                  <th>Trạng thái</th>
                  <th>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.name}</strong>
                      <small>{r.phone}</small>
                    </td>
                    <td>{r.serviceSnapshot.title}</td>
                    <td>{date(r.createdAt)}</td>
                    <td>
                      <span className={`badge ${r.status}`}>{REQUEST_STATUSES[r.status]}</span>
                    </td>
                    <td>
                      <Link className="text-link" href={`/admin/requests/${r.id}`}>
                        Xem <ArrowUpRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            {status
              ? 'Không có yêu cầu phù hợp bộ lọc.'
              : 'Chưa có yêu cầu liên hệ được tiếp nhận.'}
          </div>
        )}
      </div>
    </>
  );
}
export function AdminRequestDetail({ id }: { id: string }) {
  const [record, setRecord] = useState<ContactRequest | null>(null);
  const [status, setStatus] = useState<RequestStatus>('new');
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { csrfToken, reload } = useAdminSession();
  const load = useCallback(
    (signal?: AbortSignal) =>
      fetch(`/api/admin/requests/${id}`, { cache: 'no-store', signal })
        .then(async (response) => {
          const body = await response.json();
          if (signal?.aborted) return;
          if (!response.ok) {
            if (response.status === 401) await reload();
            throw new Error(body.error?.message ?? 'Không tìm thấy yêu cầu.');
          }
          setRecord(body.data);
          setStatus(body.data.status);
        })
        .catch((err) => {
          if (!signal?.aborted)
            setError(err instanceof Error ? err.message : 'Chưa tải được yêu cầu.');
        })
        .finally(() => {
          if (!signal?.aborted) setBusy(false);
        }),
    [id, reload],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  async function save() {
    if (!record) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/admin/requests/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({ version: record.version, status }),
      });
      const body = await response.json();
      if (!response.ok) {
        if (response.status === 401) await reload();
        throw new Error(body.error?.message ?? 'Chưa cập nhật được trạng thái.');
      }
      setRecord(body.data);
      setStatus(body.data.status);
      setNotice('Đã cập nhật trạng thái yêu cầu.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Kết nối gián đoạn. Kiểm tra lại trạng thái trước khi thử.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className="admin-heading">
        <div>
          <span className="eyebrow">YÊU CẦU LIÊN HỆ</span>
          <h1>Chi tiết yêu cầu</h1>
          <p>Thông tin dịch vụ được giữ theo thời điểm khách gửi.</p>
        </div>
        <Link href="/admin/requests" className="button button-outline">
          <ArrowLeft size={15} />
          Danh sách
        </Link>
      </div>
      {error && (
        <div className="notice error" role="alert">
          {error}
          <button className="button button-outline" onClick={() => void load()}>
            Tải lại
          </button>
        </div>
      )}
      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
      {busy ? (
        <p role="status">Đang tải chi tiết…</p>
      ) : (
        record && (
          <div className="admin-panel request-detail">
            <h2>{record.name}</h2>
            <span className={`badge ${record.status}`}>{REQUEST_STATUSES[record.status]}</span>
            <dl>
              <div>
                <dt>Số điện thoại</dt>
                <dd>{record.phone}</dd>
              </div>
              <div>
                <dt>Mã tiếp nhận</dt>
                <dd>{record.receipt}</dd>
              </div>
              <div>
                <dt>Dịch vụ tại thời điểm gửi</dt>
                <dd>
                  {record.serviceSnapshot.title}
                  <br />
                  <span className="note">Phiên bản {record.serviceSnapshot.revision}</span>
                </dd>
              </div>
              <div>
                <dt>Thời gian gửi</dt>
                <dd>{date(record.createdAt)}</dd>
              </div>
              <div>
                <dt>Khu vực thi công</dt>
                <dd>{record.location || 'Chưa cung cấp'}</dd>
              </div>
              <div>
                <dt>Thời gian mong muốn</dt>
                <dd>{record.timeframe || 'Chưa cung cấp'}</dd>
              </div>
              <div className="full">
                <dt>Mô tả yêu cầu</dt>
                <dd style={{ whiteSpace: 'pre-wrap' }}>{record.description}</dd>
              </div>
            </dl>
            <div className="status-form">
              <div className="field">
                <label htmlFor="request-status">Trạng thái xử lý</label>
                <select
                  id="request-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as RequestStatus)}
                >
                  {Object.entries(REQUEST_STATUSES).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                className="button button-navy"
                disabled={saving || status === record.status}
                onClick={() => void save()}
              >
                {saving ? 'Đang cập nhật…' : 'Cập nhật trạng thái'}
              </button>
            </div>
            <p className="note" style={{ marginTop: 20 }}>
              “Hoàn thành” nghĩa là xử lý xong yêu cầu tư vấn, không xác nhận hoàn thành thi công.
            </p>
          </div>
        )
      )}
    </>
  );
}
