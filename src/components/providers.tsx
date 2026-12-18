'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { ContactPrefill } from '@/lib/types';

const HandoffContext = createContext<{
  prefill: ContactPrefill;
  setPrefill: (value: ContactPrefill) => void;
}>({ prefill: {}, setPrefill: () => {} });
export function Providers({ children }: { children: ReactNode }) {
  const [prefill, setPrefill] = useState<ContactPrefill>({});
  return (
    <HandoffContext.Provider value={{ prefill, setPrefill }}>{children}</HandoffContext.Provider>
  );
}
export const useContactHandoff = () => useContext(HandoffContext);
