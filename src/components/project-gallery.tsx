'use client';
import { useState } from 'react';
import type { PublicContent } from '@/lib/types';
import { ProjectCard } from './content-cards';
export function ProjectGallery({ projects }: { projects: PublicContent[] }) {
  const [category, setCategory] = useState('Tất cả');
  const categories = ['Tất cả', ...new Set(projects.map((p) => p.category))];
  const filtered = projects.filter((p) => category === 'Tất cả' || p.category === category);
  return (
    <>
      <div className="filter-row" aria-label="Lọc công trình theo phân loại">
        {categories.map((c) => (
          <button key={c} aria-pressed={c === category} onClick={() => setCategory(c)}>
            {c}
          </button>
        ))}
      </div>
      {filtered.length ? (
        <div className="project-grid">
          {filtered.map((p) => (
            <ProjectCard key={p.id} item={p} />
          ))}
        </div>
      ) : (
        <div className="empty-state">Chưa có nội dung minh họa trong phân loại này.</div>
      )}
    </>
  );
}
