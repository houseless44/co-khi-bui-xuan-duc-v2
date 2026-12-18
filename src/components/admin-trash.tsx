'use client';
import { useState } from 'react';
import { AdminContent } from './admin-content';
import { AdminArticles } from './admin-articles';
export type TrashKind = 'service' | 'project' | 'article';
export function AdminTrash({ initialKind = 'service' }: { initialKind?: TrashKind }) {
  const [kind, setKind] = useState<TrashKind>(initialKind);
  return (
    <>
      <div className="filter-row" role="group" aria-label="Loại nội dung trong thùng rác">
        <button aria-pressed={kind === 'service'} onClick={() => setKind('service')}>
          Dịch vụ
        </button>
        <button aria-pressed={kind === 'project'} onClick={() => setKind('project')}>
          Công trình
        </button>
        <button aria-pressed={kind === 'article'} onClick={() => setKind('article')}>
          Bài viết
        </button>
      </div>
      {kind === 'article' ? (
        <AdminArticles key={kind} trash />
      ) : (
        <AdminContent key={kind} kind={kind} trash />
      )}
    </>
  );
}
