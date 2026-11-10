'use client';
import { useState } from 'react';
import { AdminContent } from './admin-content';
export function AdminTrash() {
  const [kind, setKind] = useState<'service' | 'project'>('service');
  return (
    <>
      <div className="filter-row">
        <button aria-pressed={kind === 'service'} onClick={() => setKind('service')}>
          Dịch vụ
        </button>
        <button aria-pressed={kind === 'project'} onClick={() => setKind('project')}>
          Công trình
        </button>
      </div>
      <AdminContent key={kind} kind={kind} trash />
    </>
  );
}
