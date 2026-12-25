'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { AdminSidebarShell } from '@/components/layout/AdminSidebar';
import { useCurrentUser } from '@/lib/auth-hooks';

export function AdminAuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data: user, isLoading } = useCurrentUser();

  useEffect(() => {
    if (isLoading) {
      return;
    }
    if (!user) {
      router.replace('/login?redirect=/admin');
      return;
    }
    if (user.role !== 'admin') {
      router.replace('/dashboard');
    }
  }, [isLoading, router, user]);

  if (isLoading || !user || user.role !== 'admin') {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-[#f6f8fb] text-slate-600">
        <Loader2 className="h-7 w-7 animate-spin text-[#0b63d6]" />
        <p className="text-sm font-medium">Memverifikasi akses Admin...</p>
      </div>
    );
  }

  return <AdminSidebarShell>{children}</AdminSidebarShell>;
}
