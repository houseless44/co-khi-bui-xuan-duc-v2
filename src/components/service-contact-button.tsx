'use client';
import { useRouter } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import type { PublicContent } from '@/lib/types';
import { useContactHandoff } from './providers';
export function ServiceContactButton({ service }: { service: PublicContent }) {
  const { setPrefill } = useContactHandoff();
  const router = useRouter();
  return (
    <button
      className="button button-navy"
      onClick={() => {
        setPrefill({ serviceId: service.id, serviceRevision: service.revision });
        router.push('/contact#consultation-form');
      }}
    >
      Gửi yêu cầu tư vấn <ArrowUpRight size={18} />
    </button>
  );
}
