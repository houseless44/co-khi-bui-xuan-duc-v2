'use client';
import { Button } from '@/components/ui/button';
import { Illustration as Image } from '@/components/illustration';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useCallback } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowLeft, Plus, Save, Send, Trash2, Undo2, EyeOff, AlertTriangle } from 'lucide-react';
import { MediaUpload } from './media-upload';
import { GalleryEditor } from './gallery-editor';
import { contentDraftSchema } from '@/lib/validation';
import type { ContentDraft, ContentKind, ContentRecord } from '@/lib/types';
import { ContentEditorialFields } from './content-editorial-fields';
import { useAdminSession } from './admin-shell';
const blank: ContentDraft = {
  title: '',
  slug: '',
  summary: '',
  description: '',
  category: '',
  image: '',
  scope: [],
};
const labels = { draft: 'Nháp', published: 'Đã công bố', hidden: 'Đã ẩn' };
type Action = 'save' | 'publish' | 'hide' | 'trash' | 'restore';
export function AdminContent({
  kind,
  trash = false,
  galleryEnabled = false,
}: {
  kind: ContentKind;
  trash?: boolean;
  galleryEnabled?: boolean;
}) {
  const { csrfToken, reload } = useAdminSession();
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState('');
  const [records, setRecords] = useState<ContentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<ContentRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<ContentDraft>(blank);
  const [baseline, setBaseline] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(0);
  const trackUpload = (active: boolean) =>
    setUploading((count) => Math.max(0, count + (active ? 1 : -1)));
  const [confirm, setConfirm] = useState<{ action: Action; record: ContentRecord } | null>(null);
  const [exitConfirm, setExitConfirm] = useState(false);
  const title = kind === 'service' ? 'dịch vụ' : 'công trình';
  const dirty = (creating || selected !== null) && JSON.stringify(draft) !== baseline;
  const load = useCallback(
    (signal?: AbortSignal) =>
      fetch(`/api/admin/content?kind=${kind}${trash ? '&trash=1' : ''}`, {
        cache: 'no-store',
        signal,
      })
        .then(async (response) => {
          const body = await response.json();
          if (signal?.aborted) return;
          if (!response.ok) {
            if (response.status === 401) await reload();
            throw new Error(body.error?.message ?? 'Chưa tải được nội dung.');
          }
          setRecords(body.data);
        })
        .catch((err) => {
          if (!signal?.aborted) setError(err instanceof Error ? err.message : 'Lỗi tải dữ liệu.');
        })
        .finally(() => {
          if (!signal?.aborted) setLoading(false);
        }),
    [kind, trash, reload],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => event.preventDefault();
    const navigate = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const anchor = (event.target as Element).closest('a[href]');
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        anchor.target === '_blank' ||
        anchor.hasAttribute('download')
      )
        return;
      const next = new URL(anchor.href, window.location.href);
      if (
        next.href === window.location.href ||
        (next.hash && next.pathname === window.location.pathname)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      setPendingHref(next.href);
      setExitConfirm(true);
    };
    window.addEventListener('beforeunload', handler);
    document.addEventListener('click', navigate, true);
    return () => {
      window.removeEventListener('beforeunload', handler);
      document.removeEventListener('click', navigate, true);
    };
  }, [dirty]);
  function edit(record: ContentRecord) {
    setSelected(record);
    setCreating(false);
    setDraft(structuredClone(record.draft));
    setBaseline(JSON.stringify(record.draft));
    setError('');
    setNotice('');
  }
  function create() {
    setSelected(null);
    setCreating(true);
    setDraft({ ...blank });
    setBaseline(JSON.stringify(blank));
    setError('');
    setNotice('');
  }
  function leave() {
    if (dirty) {
      setExitConfirm(true);
      return;
    }
    setSelected(null);
    setCreating(false);
  }
  async function mutate(action: Action, record = selected) {
    if (busy || uploading > 0) return;
    const normalizedDraft = {
      ...draft,
      scope: draft.scope.map((item) => item.trim()).filter(Boolean),
    };
    if (action === 'save') {
      const checked = contentDraftSchema.safeParse(normalizedDraft);
      if (!checked.success) {
        setError(
          checked.error.issues
            .map((issue) => String(issue.path[0]) + ': ' + issue.message)
            .join(' '),
        );
        return;
      }
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(
        record ? `/api/admin/content/${record.id}` : '/api/admin/content',
        {
          method: record ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
          body: JSON.stringify(
            record
              ? {
                  action,
                  version: record.version,
                  ...(action === 'save' ? { draft: normalizedDraft } : {}),
                }
              : { kind, draft: normalizedDraft },
          ),
        },
      );
      const body = await response.json();
      if (!response.ok) {
        if (response.status === 401) await reload();
        throw new Error(body.error?.message ?? 'Thao tác chưa hoàn thành.');
      }
      const updated: ContentRecord = body.data;
      if (action === 'save') {
        setSelected(updated);
        setCreating(false);
        setDraft(structuredClone(updated.draft));
        setBaseline(JSON.stringify(updated.draft));
        setNotice('Đã lưu bản làm việc. Nội dung chưa tự xuất bản.');
      } else {
        setSelected(null);
        setCreating(false);
        setNotice(
          action === 'publish'
            ? 'Đã xuất bản phiên bản mới.'
            : action === 'hide'
              ? 'Đã ẩn nội dung.'
              : action === 'trash'
                ? 'Đã chuyển vào thùng rác.'
                : 'Đã khôi phục về Nháp.',
        );
      }
      setConfirm(null);
      await load();
    } catch (err) {
      setConfirm(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Kết nối gián đoạn. Kiểm tra trạng thái trước khi thử lại.',
      );
    } finally {
      setBusy(false);
    }
  }
  const editing = creating || selected !== null;
  return (
    <>
      <div className="admin-heading">
        <div>
          <span className="eyebrow">
            CMS / {trash ? 'THÙNG RÁC' : kind === 'service' ? 'DỊCH VỤ' : 'CÔNG TRÌNH'}
          </span>
          <h1>
            {editing
              ? creating
                ? `Thêm ${title}`
                : `Chỉnh sửa ${title}`
              : trash
                ? `Thùng rác ${title}`
                : kind === 'service'
                  ? 'Dịch vụ'
                  : 'Công trình minh họa'}
          </h1>
          <p>
            {editing
              ? 'Lưu bản làm việc và chủ động xuất bản khi nội dung đã sẵn sàng.'
              : trash
                ? 'Nội dung ở đây không hiển thị công khai. Khôi phục sẽ trở về Nháp.'
                : 'Quản lý nội dung, phiên bản công khai và trạng thái xuất bản.'}
          </p>
        </div>
        {!editing && !trash && (
          <button className="button button-navy" onClick={create}>
            <Plus size={17} />
            Thêm {title}
          </button>
        )}
        {editing && (
          <button className="button button-outline" onClick={leave}>
            <ArrowLeft size={16} />
            Về danh sách
          </button>
        )}
      </div>
      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
      {editing ? (
        <>
          <div className="editor-grid">
            <section className="admin-panel">
              <DraftFields value={draft} onChange={setDraft} />
            </section>
            <aside className="editor-sidebar">
              <div className="admin-panel editor-meta">
                <strong>Trạng thái nội dung</strong>
                <span className={`badge ${selected?.visibility ?? 'draft'}`}>
                  {labels[selected?.visibility ?? 'draft']}
                </span>
                <p style={{ marginTop: 20 }}>
                  {selected?.published
                    ? `Bản công khai: phiên bản ${selected.published.revision}.`
                    : 'Chưa có phiên bản công khai.'}
                </p>
                <p>
                  Phiên bản đang chỉnh sửa độc lập với bản đã công bố. Hãy lưu trước khi xuất bản.
                </p>
                {dirty && (
                  <p>
                    <AlertTriangle size={14} /> Có thay đổi chưa lưu.
                  </p>
                )}
                <div className="editor-actions">
                  <Button
                    variant="default"
                    disabled={busy || uploading > 0 || (!dirty && !creating)}
                    onClick={() => void mutate('save')}
                  >
                    <Save size={16} />
                    {busy ? 'Đang xử lý…' : 'Lưu bản làm việc'}
                  </Button>
                  {selected && (
                    <Button
                      variant="gold"
                      disabled={busy || uploading > 0 || dirty}
                      onClick={() => setConfirm({ action: 'publish', record: selected })}
                    >
                      <Send size={16} />
                      Xuất bản
                    </Button>
                  )}
                </div>
              </div>
              <div className="admin-panel editor-meta">
                <strong>Hình ảnh minh họa</strong>
                <MediaUpload
                  onUploadingChange={trackUpload}
                  key={selected?.id ?? 'new-content'}
                  onUploaded={(url) => setDraft((current) => ({ ...current, image: url }))}
                />
                {contentDraftSchema.shape.image.safeParse(draft.image).success && (
                  <Image
                    width={1200}
                    height={900}
                    unoptimized
                    src={draft.image}
                    alt="Xem trước ảnh bản làm việc"
                    style={{ width: '100%', height: 170, objectFit: 'cover' }}
                  />
                )}
                <p>Chỉ sử dụng ảnh có quyền phù hợp. Ảnh ở bản làm việc chưa tự công khai.</p>
                <p>Tải ảnh xong cần lưu bản làm việc rồi xuất bản. Thay ảnh không xóa file cũ.</p>
                <GalleryEditor
                  onUploadingChange={trackUpload}
                  key={selected?.id ?? 'new-gallery'}
                  enabled={galleryEnabled}
                  value={draft.gallery}
                  onChange={(gallery) => setDraft((current) => ({ ...current, gallery }))}
                />
              </div>
            </aside>
          </div>
        </>
      ) : (
        <div className="admin-panel">
          {loading ? (
            <p role="status">Đang tải nội dung…</p>
          ) : records.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nội dung</th>
                    <th>Trạng thái</th>
                    <th>Phiên bản công khai</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((record) => (
                    <tr key={record.id}>
                      <td>
                        <strong>{record.draft.title}</strong>
                        <small>
                          {record.draft.category} · /{record.draft.slug}
                        </small>
                      </td>
                      <td>
                        <span className={`badge ${record.visibility}`}>
                          {trash ? 'Trong thùng rác' : labels[record.visibility]}
                        </span>
                      </td>
                      <td>
                        {record.published
                          ? `Phiên bản ${record.published.revision}`
                          : 'Chưa xuất bản'}
                      </td>
                      <td>
                        <div className="row-actions">
                          {trash ? (
                            <button onClick={() => setConfirm({ action: 'restore', record })}>
                              <Undo2 size={12} /> Khôi phục
                            </button>
                          ) : (
                            <>
                              <button onClick={() => edit(record)}>Chỉnh sửa</button>
                              {record.visibility === 'published' && (
                                <button onClick={() => setConfirm({ action: 'hide', record })}>
                                  <EyeOff size={12} /> Ẩn
                                </button>
                              )}
                              <button onClick={() => setConfirm({ action: 'trash', record })}>
                                <Trash2 size={12} /> Xóa
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              {trash ? 'Thùng rác đang trống.' : `Chưa có ${title}. Bắt đầu bằng một bản nháp mới.`}
            </div>
          )}
        </div>
      )}
      <Dialog.Root
        open={!!confirm}
        onOpenChange={(open) => {
          if (!open && !busy) setConfirm(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="confirm-dialog">
            <Dialog.Title>
              {confirm?.action === 'trash'
                ? 'Chuyển vào thùng rác?'
                : confirm?.action === 'restore'
                  ? 'Khôi phục về Nháp?'
                  : confirm?.action === 'hide'
                    ? 'Ẩn nội dung công khai?'
                    : 'Xuất bản nội dung?'}
            </Dialog.Title>
            <Dialog.Description>
              {confirm?.record.draft.title}.{' '}
              {confirm?.action === 'publish'
                ? 'Bản làm việc đã lưu sẽ trở thành phiên bản công khai.'
                : confirm?.action === 'restore'
                  ? 'Nội dung sẽ chưa công khai cho tới khi được xuất bản lại.'
                  : 'Nội dung sẽ ngừng hiển thị công khai và không được dùng làm nguồn tư vấn dịch vụ.'}
            </Dialog.Description>
            <div className="editor-actions">
              <Dialog.Close className="button button-outline" disabled={busy}>
                Quay lại
              </Dialog.Close>
              <button
                disabled={busy}
                className={`button ${confirm?.action === 'trash' ? 'button-danger' : 'button-navy'}`}
                onClick={() => confirm && void mutate(confirm.action, confirm.record)}
              >
                {busy ? 'Đang xử lý…' : 'Xác nhận'}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Dialog.Root open={exitConfirm} onOpenChange={setExitConfirm}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="confirm-dialog">
            <Dialog.Title>Rời bản chỉnh sửa?</Dialog.Title>
            <Dialog.Description>
              Thay đổi chưa lưu sẽ không được giữ. Bản công khai không bị ảnh hưởng.
            </Dialog.Description>
            <div className="editor-actions">
              <Dialog.Close className="button button-outline">Tiếp tục chỉnh sửa</Dialog.Close>
              <button
                className="button button-danger"
                onClick={() => {
                  setExitConfirm(false);
                  setSelected(null);
                  setCreating(false);
                  if (pendingHref) {
                    const destination = new URL(pendingHref);
                    setPendingHref('');
                    router.push(destination.pathname + destination.search + destination.hash);
                  }
                }}
              >
                Rời và bỏ thay đổi
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
function DraftFields({
  value,
  onChange,
}: {
  value: ContentDraft;
  onChange: (draft: ContentDraft) => void;
}) {
  const fields: [keyof ContentDraft, string, number][] = [
    ['title', 'Tiêu đề', 120],
    ['slug', 'Đường dẫn (slug)', 120],
    ['category', 'Phân loại', 80],
    ['summary', 'Mô tả ngắn', 280],
    ['description', 'Nội dung chi tiết', 6000],
    ['image', 'Đường dẫn ảnh minh họa', 512],
  ];
  return (
    <>
      {fields.map(([key, label, max]) => (
        <div className="field" key={key}>
          <label htmlFor={`draft-${key}`}>{label}</label>
          {key === 'description' || key === 'summary' ? (
            <textarea
              id={`draft-${key}`}
              value={String(value[key])}
              maxLength={max}
              rows={key === 'description' ? 8 : 3}
              onChange={(e) => onChange({ ...value, [key]: e.target.value })}
            />
          ) : (
            <input
              id={`draft-${key}`}
              value={String(value[key])}
              maxLength={max}
              onChange={(e) => onChange({ ...value, [key]: e.target.value })}
            />
          )}
        </div>
      ))}
      <div className="field">
        <label htmlFor="draft-scope">
          Nội dung có thể trao đổi <span>— mỗi dòng một mục</span>
        </label>
        <textarea
          id="draft-scope"
          value={value.scope.join('\n')}
          rows={4}
          onChange={(e) => onChange({ ...value, scope: e.target.value.split('\n') })}
        />
      </div>
      <ContentEditorialFields value={value} onChange={onChange} />
    </>
  );
}
