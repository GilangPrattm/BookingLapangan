'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import { Toaster } from 'sonner';
import { IdleLogoutGuard } from '@/components/auth/IdleLogoutGuard';
import { CartProvider } from '@/stores/cart-context';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: (failureCount, error) => {
              const status = (error as { status?: number })?.status;
              if (status === 401 || status === 403 || status === 404) {
                return false;
              }
              return failureCount < 1;
            },
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <IdleLogoutGuard />
        <CartProvider>
          {children}
          <Toaster
            position="top-right"
            richColors
            closeButton
            style={{ zIndex: 500 }}
            toastOptions={{
              classNames: {
                toast:
                  'rounded-2xl border border-slate-200/80 shadow-lg font-sans',
              },
            }}
          />
        </CartProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
