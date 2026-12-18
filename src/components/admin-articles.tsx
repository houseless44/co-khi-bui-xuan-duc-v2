'use client';
import './admin-articles.css';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useAdminSession } from './admin-shell';
import { MediaUpload } from './media-upload';
import { GalleryEditor } from './gallery-editor';
import { Illustration } from './illustration';
import {
  ARTICLE_TOPICS,
  type ArticleDraft,
  type ArticleRecord,
  type ArticleMutation,
} from '@/lib/article-types';
import type { PublicContent } from '@/lib/types';
import { articleDraftSchema, articleRecoverySchema } from '@/lib/article-validation';

const emptyDraft = (): ArticleDraft => ({
  title: '',
  slug: '',
  summary: '',
  topic: 'preparation',
  image: '',
  imageAlt: '',
  imageCredit: '',
  sections: [],
  sources: [],
  seoTitle: '',
  seoDescription: '',
  relatedServiceIds: [],
  activityEvidence: '',
  activityVerified: false,
});
const states = { draft: 'Nháp', published: 'Đã công bố', hidden: 'Đã ẩn' };
type Action = ArticleMutation['action'];
const recoveryKey = 'v2.article-editor.recovery';

export function AdminArticles({
  trash = false,
  galleryEnabled = false,
}: {
  trash?: boolean;
  galleryEnabled?: boolean;
}) {
  const { csrfToken, reload } = useAdminSession();
  const router = useRouter();
  const [records, setRecords] = useState<ArticleRecord[]>([]);
  const [services, setServices] = useState<PublicContent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<ArticleRecord | null>(null);
  const [draft, setDraft] = useState<ArticleDraft | null>(null);
  const [baseline, setBaseline] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(0);
  const trackUpload = (active: boolean) =>
    setUploading((count) => Math.max(0, count + (active ? 1 : -1)));
  const [conflict, setConflict] = useState(false);
  const [confirm, setConfirm] = useState<{ action: Action; record: ArticleRecord } | null>(null);
  const [exit, setExit] = useState<{ href?: string } | null>(null);
  const dirty = draft !== null && JSON.stringify(draft) !== baseline;

  const load = useCallback(
    async (signal?: AbortSignal) => {
      await Promise.resolve();
      if (signal?.aborted) return;
      try {
        const response = await fetch(`/api/admin/articles?trash=${trash ? 1 : 0}`, {
          cache: 'no-store',
          signal,
        });
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error?.message ?? 'Chưa tải được danh sách bài viết.');
        if (!signal?.aborted) setRecords(body.data);
      } catch (reason) {
        if (!signal?.aborted)
          setError(reason instanceof Error ? reason.message : 'Lỗi tải bài viết.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [trash],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    void fetch('/api/public/services', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const body = await response.json();
        if (!controller.signal.aborted) setServices(body.data);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError('Chưa tải được dịch vụ liên quan. Có thể tiếp tục soạn bài và thử tải lại sau.');
      });
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    if (trash) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const saved = sessionStorage.getItem(recoveryKey);
        if (!saved) return;
        const recovered = JSON.parse(saved);
        const checked = articleRecoverySchema.safeParse(recovered.draft);
        if (checked.success) {
          setDraft(checked.data);
          setSelected(recovered.record ?? null);
          setBaseline('');
          setConflict(Boolean(recovered.record));
          setNotice(
            'Đã phục hồi nội dung chưa lưu trong tab này. Kiểm tra phiên bản hiện tại trước khi tiếp tục.',
          );
        }
        sessionStorage.removeItem(recoveryKey);
      } catch {
        setError('Không đọc được bản khôi phục trong tab.');
      }
    });
    return () => {
      active = false;
    };
  }, [trash]);

  useEffect(() => {
    // Keep tab-local recovery before upload/auth redirects or App Router Back can unmount us.
    if (!draft) return;
    try {
      if (dirty) sessionStorage.setItem(recoveryKey, JSON.stringify({ draft, record: selected }));
      else sessionStorage.removeItem(recoveryKey);
    } catch {
      /* Editing remains available when browser storage is unavailable. */
    }
  }, [draft, selected, dirty]);

  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => event.preventDefault();
    const navigate = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const target = (event.target as Element).closest('a[href]');
      if (
        !(target instanceof HTMLAnchorElement) ||
        target.target === '_blank' ||
        target.hasAttribute('download')
      )
        return;
      const destination = new URL(target.href);
      if (
        destination.href === location.href ||
        (destination.pathname === location.pathname && destination.hash)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      setExit({ href: destination.href });
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', navigate, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', navigate, true);
    };
  }, [dirty]);

  function edit(record: ArticleRecord | null) {
    const next = record ? structuredClone(record.draft) : emptyDraft();
    setSelected(record);
    setDraft(next);
    setBaseline(JSON.stringify(next));
    setConflict(false);
    setError('');
    setNotice('');
  }
  function close() {
    if (dirty) setExit({});
    else {
      setDraft(null);
      setSelected(null);
    }
  }
  async function mutate(action: Action, record = selected) {
    if (busy || uploading > 0 || conflict) return;
    const checked = action === 'save' ? articleDraftSchema.safeParse(draft) : null;
    if (checked && !checked.success) {
      setError(
        checked.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join(' '),
      );
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(
        record ? `/api/admin/articles/${record.id}` : '/api/admin/articles',
        {
          method: record ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
          body: JSON.stringify(
            record
              ? {
                  action,
                  version: record.version,
                  ...(action === 'save' ? { draft: checked?.data } : {}),
                }
              : { draft: checked?.data },
          ),
        },
      );
      const body = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          if (draft)
            sessionStorage.setItem(recoveryKey, JSON.stringify({ draft, record: selected }));
          await reload();
        }
        if (response.status === 409 && body.error?.code !== 'SLUG_CONFLICT') {
          setConflict(true);
          await load();
        }
        throw new Error(
          body.error?.message ?? 'Thao tác chưa hoàn tất. Nội dung đang soạn vẫn được giữ.',
        );
      }
      const updated: ArticleRecord = body.data;
      if (action === 'save') {
        setSelected(updated);
        setDraft(structuredClone(updated.draft));
        setBaseline(JSON.stringify(updated.draft));
        setNotice('Đã lưu bản làm việc. Bài viết chưa tự xuất bản.');
      } else {
        sessionStorage.removeItem(recoveryKey);
        setSelected(null);
        setDraft(null);
        setNotice(
          action === 'publish'
            ? 'Đã xuất bản bài viết.'
            : action === 'hide'
              ? 'Đã ẩn bài viết.'
              : action === 'trash'
                ? 'Đã chuyển bài viết vào thùng rác.'
                : 'Đã khôi phục bài viết về Nháp.',
        );
      }
      await load();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Kết nối gián đoạn. Kiểm tra phiên bản trước khi thử lại.',
      );
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  return (
    <>
      <div className="admin-heading">
        <div>
          <span className="eyebrow">CMS / BÀI VIẾT</span>
          <h1>
            {draft
              ? selected
                ? 'Chỉnh sửa bài viết'
                : 'Thêm bài viết'
              : trash
                ? 'Bài viết đã xóa'
                : 'Tin tức & Kiến thức cơ khí'}
          </h1>
          <p>
            Lưu bản làm việc độc lập với nội dung công bố. Không trình bày hoạt động giả lập thành
            sự kiện thực tế.
          </p>
        </div>
        {draft ? (
          <button className="button button-outline" disabled={busy} onClick={close}>
            Về danh sách
          </button>
        ) : (
          !trash && (
            <button className="button button-navy" onClick={() => edit(null)}>
              Thêm bài viết
            </button>
          )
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
      {conflict && (
        <div className="notice error" role="alert">
          <p>
            Phiên bản có thể đã thay đổi. Bản đang soạn được giữ lại; không tự gửi lại thao tác.
          </p>
          <button className="button button-outline" onClick={() => setExit({ href: '' })}>
            Bỏ bản đang soạn và tải bản hiện tại
          </button>
        </div>
      )}
      {draft ? (
        <div className="editor-grid">
          <section className="admin-panel">
            <fieldset disabled={busy} className="article-editor-fields">
              <legend>Nội dung bài viết</legend>
              <ArticleFields value={draft} onChange={setDraft} services={services} />
            </fieldset>
          </section>
          <aside className="editor-sidebar">
            <div className="admin-panel editor-meta">
              <strong>Xuất bản bài viết</strong>
              <span className={`badge ${selected?.visibility ?? 'draft'}`}>
                {states[selected?.visibility ?? 'draft']}
              </span>
              <p>
                {selected?.published
                  ? `Bản công khai: phiên bản ${selected.published.revision}.`
                  : 'Chưa có phiên bản công khai.'}
              </p>
              <p>
                Lưu không thay đổi bản công khai. Xuất bản là thao tác riêng sau khi kiểm tra nguồn
                và quyền sử dụng ảnh.
              </p>
              {dirty && <p>Có thay đổi chưa lưu.</p>}
              <div className="editor-actions">
                <button
                  className="button button-navy"
                  disabled={busy || uploading > 0 || conflict || (!dirty && !!selected)}
                  onClick={() => void mutate('save')}
                >
                  {busy ? 'Đang xử lý…' : 'Lưu bản làm việc'}
                </button>
                {selected && (
                  <button
                    className="button button-gold"
                    disabled={busy || uploading > 0 || dirty || conflict}
                    onClick={() => setConfirm({ action: 'publish', record: selected })}
                  >
                    Xuất bản
                  </button>
                )}
              </div>
            </div>
            <div className="admin-panel editor-meta">
              <strong>Ảnh minh họa</strong>
              <MediaUpload
                onUploadingChange={trackUpload}
                key={selected?.id ?? 'new-article'}
                onUploaded={(image) => setDraft((value) => (value ? { ...value, image } : value))}
              />
              {articleDraftSchema.shape.image.safeParse(draft.image).success && draft.image && (
                <Illustration
                  src={draft.image}
                  alt="Ảnh bìa bản làm việc"
                  width={600}
                  height={400}
                  style={{ width: '100%', height: 'auto' }}
                />
              )}
              <p>
                Ảnh tải lên chưa tự công khai; chỉ sử dụng bản xuất bản hợp lệ. Bổ sung mô tả ảnh và
                nguồn/quyền sử dụng.
              </p>
              <GalleryEditor
                onUploadingChange={trackUpload}
                key={selected?.id ?? 'new-gallery'}
                enabled={galleryEnabled}
                value={draft.gallery}
                onChange={(gallery) => setDraft((value) => (value ? { ...value, gallery } : value))}
              />
            </div>
          </aside>
        </div>
      ) : (
        <div className="admin-panel">
          <p>
            <Link href={trash ? '/admin/articles' : '/admin/trash?kind=article'}>
              {trash ? 'Về danh sách bài viết' : 'Xem bài viết đã xóa'}
            </Link>
          </p>
          {loading ? (
            <p role="status">Đang tải bài viết…</p>
          ) : records.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Bài viết</th>
                    <th>Trạng thái</th>
                    <th>Bản công khai</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((record) => (
                    <tr key={record.id}>
                      <td>
                        <strong>{record.draft.title}</strong>
                        <small>
                          {ARTICLE_TOPICS[record.draft.topic]} · /news/{record.draft.slug}
                        </small>
                      </td>
                      <td>
                        <span className={`badge ${record.visibility}`}>
                          {trash ? 'Trong thùng rác' : states[record.visibility]}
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
                            <button
                              disabled={busy}
                              onClick={() => setConfirm({ action: 'restore', record })}
                            >
                              Khôi phục
                            </button>
                          ) : (
                            <>
                              <button disabled={busy} onClick={() => edit(record)}>
                                Chỉnh sửa
                              </button>
                              {record.visibility === 'published' && (
                                <button
                                  disabled={busy}
                                  onClick={() => setConfirm({ action: 'hide', record })}
                                >
                                  Ẩn
                                </button>
                              )}
                              <button
                                disabled={busy}
                                onClick={() => setConfirm({ action: 'trash', record })}
                              >
                                Xóa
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
              {trash
                ? 'Chưa có bài viết đã xóa. Các bài được xóa tạm vẫn có thể khôi phục tại đây.'
                : 'Chưa có bài viết. Bắt đầu bằng một bản nháp.'}
            </div>
          )}
          <button className="button button-outline" disabled={busy} onClick={() => void load()}>
            Tải lại danh sách
          </button>
        </div>
      )}
      <ConfirmDialog
        open={!!confirm}
        onClose={() => !busy && setConfirm(null)}
        title={
          confirm?.action === 'publish'
            ? 'Xuất bản bài viết?'
            : confirm?.action === 'restore'
              ? 'Khôi phục về Nháp?'
              : confirm?.action === 'hide'
                ? 'Ẩn bài viết công khai?'
                : 'Chuyển bài viết vào thùng rác?'
        }
        description={`${confirm?.record.draft.title ?? ''}. ${confirm?.action === 'publish' ? 'Bản làm việc đã lưu sẽ thay thế nội dung công khai.' : confirm?.action === 'restore' ? 'Bài viết cần được xuất bản lại để hiển thị.' : 'Bài viết sẽ không còn truy cập công khai.'}`}
        busy={busy}
        onConfirm={() => confirm && void mutate(confirm.action, confirm.record)}
      />
      <ConfirmDialog
        open={!!exit}
        onClose={() => setExit(null)}
        title="Bỏ thay đổi chưa lưu?"
        description="Nội dung đang soạn sẽ bị bỏ. Bản công khai không bị ảnh hưởng."
        onConfirm={() => {
          sessionStorage.removeItem(recoveryKey);
          if (conflict && selected && !exit?.href) {
            const latest = records.find((record) => record.id === selected.id);
            if (latest) edit(latest);
            else {
              setDraft(null);
              setSelected(null);
              setConflict(false);
            }
          } else {
            setDraft(null);
            setSelected(null);
            setConflict(false);
          }
          const href = exit?.href;
          setExit(null);
          if (href) {
            const url = new URL(href);
            if (url.origin === location.origin) router.push(url.pathname + url.search + url.hash);
            else location.assign(url.href);
          }
        }}
      />
    </>
  );
}

function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  onConfirm,
  busy = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  onConfirm: () => void;
  busy?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(value) => !value && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="confirm-dialog">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
          <div className="editor-actions">
            <Dialog.Close className="button button-outline" disabled={busy}>
              Quay lại
            </Dialog.Close>
            <button className="button button-navy" disabled={busy} onClick={onConfirm}>
              {busy ? 'Đang xử lý…' : 'Xác nhận'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ArticleFields({
  value,
  onChange,
  services,
}: {
  value: ArticleDraft;
  onChange: (draft: ArticleDraft) => void;
  services: PublicContent[];
}) {
  const text = (
    key:
      | 'title'
      | 'slug'
      | 'summary'
      | 'image'
      | 'imageAlt'
      | 'imageCredit'
      | 'seoTitle'
      | 'seoDescription'
      | 'activityEvidence',
    label: string,
    max: number,
    multiline = false,
  ) => (
    <div className="field" key={key}>
      <label htmlFor={`article-${key}`}>{label}</label>
      {multiline ? (
        <textarea
          id={`article-${key}`}
          value={value[key]}
          maxLength={max}
          rows={4}
          onChange={(event) => onChange({ ...value, [key]: event.target.value })}
        />
      ) : (
        <input
          id={`article-${key}`}
          value={value[key]}
          maxLength={max}
          onChange={(event) => onChange({ ...value, [key]: event.target.value })}
        />
      )}
    </div>
  );
  return (
    <>
      {text('title', 'Tiêu đề bài viết', 120)}
      {text('slug', 'Đường dẫn bài viết (slug)', 120)}
      {text('summary', 'Tóm tắt bài viết', 280, true)}
      <div className="field">
        <label htmlFor="article-topic">Chủ đề</label>
        <select
          id="article-topic"
          value={value.topic}
          onChange={(event) =>
            onChange({ ...value, topic: event.target.value as ArticleDraft['topic'] })
          }
        >
          {Object.entries(ARTICLE_TOPICS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {text('image', 'Đường dẫn ảnh minh họa', 512)}
      {text('imageAlt', 'Mô tả ảnh cho người đọc', 180)}
      {text('imageCredit', 'Nguồn và quyền sử dụng ảnh', 240)}
      <fieldset className="editorial-fieldset">
        <legend>Các phần nội dung</legend>
        <p>Văn bản thuần, không nhập mã HTML. Tối đa 12 phần.</p>
        {value.sections.map((section, index) => (
          <div className="editorial-item" key={index}>
            <div className="field">
              <label htmlFor={`section-heading-${index}`}>Tiêu đề phần {index + 1}</label>
              <input
                id={`section-heading-${index}`}
                value={section.heading}
                maxLength={120}
                onChange={(event) =>
                  onChange({
                    ...value,
                    sections: value.sections.map((item, position) =>
                      position === index ? { ...item, heading: event.target.value } : item,
                    ),
                  })
                }
              />
            </div>
            <div className="field">
              <label htmlFor={`section-body-${index}`}>Nội dung phần {index + 1}</label>
              <textarea
                id={`section-body-${index}`}
                rows={7}
                value={section.body}
                maxLength={4000}
                onChange={(event) =>
                  onChange({
                    ...value,
                    sections: value.sections.map((item, position) =>
                      position === index ? { ...item, body: event.target.value } : item,
                    ),
                  })
                }
              />
            </div>
            <button
              className="button button-outline"
              onClick={() =>
                onChange({
                  ...value,
                  sections: value.sections.filter((_, position) => position !== index),
                })
              }
            >
              Bỏ phần {index + 1}
            </button>
          </div>
        ))}
        <button
          className="button button-outline"
          disabled={value.sections.length >= 12}
          onClick={() =>
            onChange({ ...value, sections: [...value.sections, { heading: '', body: '' }] })
          }
        >
          Thêm phần nội dung
        </button>
      </fieldset>
      <fieldset className="editorial-fieldset">
        <legend>Nguồn tham khảo</legend>
        <p>Đối chiếu nội dung với nguồn tin cậy trước khi xuất bản. Tối đa 8 nguồn.</p>
        {value.sources.map((source, index) => (
          <div className="editorial-item" key={index}>
            <div className="field">
              <label htmlFor={`source-title-${index}`}>Tên nguồn {index + 1}</label>
              <input
                id={`source-title-${index}`}
                value={source.title}
                maxLength={160}
                onChange={(event) =>
                  onChange({
                    ...value,
                    sources: value.sources.map((item, position) =>
                      position === index ? { ...item, title: event.target.value } : item,
                    ),
                  })
                }
              />
            </div>
            <div className="field">
              <label htmlFor={`source-url-${index}`}>URL nguồn {index + 1}</label>
              <input
                id={`source-url-${index}`}
                value={source.url}
                maxLength={1500}
                onChange={(event) =>
                  onChange({
                    ...value,
                    sources: value.sources.map((item, position) =>
                      position === index ? { ...item, url: event.target.value } : item,
                    ),
                  })
                }
              />
            </div>
            <button
              className="button button-outline"
              onClick={() =>
                onChange({
                  ...value,
                  sources: value.sources.filter((_, position) => position !== index),
                })
              }
            >
              Bỏ nguồn {index + 1}
            </button>
          </div>
        ))}
        <button
          className="button button-outline"
          disabled={value.sources.length >= 8}
          onClick={() =>
            onChange({ ...value, sources: [...value.sources, { title: '', url: '' }] })
          }
        >
          Thêm nguồn tham khảo
        </button>
      </fieldset>
      <fieldset className="editorial-fieldset">
        <legend>Dịch vụ liên quan đang công bố</legend>
        {services.length ? (
          services.map((service) => (
            <label className="checkbox-field" key={service.id}>
              <input
                type="checkbox"
                checked={value.relatedServiceIds.includes(service.id)}
                disabled={
                  !value.relatedServiceIds.includes(service.id) &&
                  value.relatedServiceIds.length >= 5
                }
                onChange={(event) =>
                  onChange({
                    ...value,
                    relatedServiceIds: event.target.checked
                      ? [...value.relatedServiceIds, service.id]
                      : value.relatedServiceIds.filter((id) => id !== service.id),
                  })
                }
              />
              {service.title}
            </label>
          ))
        ) : (
          <p>Chưa có dịch vụ khả dụng để liên kết.</p>
        )}
        {value.relatedServiceIds.some((id) => !services.some((service) => service.id === id)) && (
          <p>
            Một số dịch vụ đã chọn hiện không còn công bố. Liên kết công khai chỉ dẫn tới dịch vụ
            còn hợp lệ.
          </p>
        )}
      </fieldset>
      {text('seoTitle', 'Tiêu đề SEO (tùy chọn)', 70)}
      {text('seoDescription', 'Mô tả SEO (tùy chọn)', 160, true)}
      {value.topic === 'workshop' && (
        <fieldset className="editorial-fieldset">
          <legend>Xác minh hoạt động thực tế</legend>
          <p>
            Không xuất bản hoạt động xưởng giả lập dưới dạng tin có thật. Ghi căn cứ đã kiểm tra;
            phần này chỉ dành cho quản trị viên.
          </p>
          {text('activityEvidence', 'Căn cứ xác minh hoạt động', 2000, true)}
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={value.activityVerified}
              onChange={(event) => onChange({ ...value, activityVerified: event.target.checked })}
            />
            Tôi xác nhận đã kiểm tra tư liệu của hoạt động thực tế này.
          </label>
        </fieldset>
      )}
    </>
  );
}
