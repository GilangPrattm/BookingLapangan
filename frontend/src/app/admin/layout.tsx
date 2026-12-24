import type { ReactNode } from 'react';
import { AdminAuthGate } from '@/components/layout/AdminAuthGate';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminAuthGate>{children}</AdminAuthGate>;
}
