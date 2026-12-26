'use client';

import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { ApiError, api } from '@/lib/api';
import { AUTH_QUERY_KEY, useCurrentUser } from '@/lib/auth-hooks';
import {
  clearAuthActivity,
  IDLE_ACTIVITY_STORAGE_KEY,
  IDLE_TIMEOUT_MS,
  markAuthActivity,
  readAuthActivity,
} from '@/lib/idle-session';

const ACTIVITY_EVENTS: string[] = [
  'mousedown',
  'mousemove',
  'keydown',
  'scroll',
  'touchstart',
  'click',
  'pointerdown',
];

const ACTIVITY_THROTTLE_MS = 1_000;

export function IdleLogoutGuard() {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useCurrentUser();

  const pathnameRef = useRef(pathname);
  const timeoutRef = useRef<number | null>(null);
  const lastActivityRef = useRef(0);
  const lastRecordedRef = useRef(0);
  const loggingOutRef = useRef(false);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (isLoading || user === undefined) {
      return;
    }

    if (!user) {
      loggingOutRef.current = false;
      clearAuthActivity();
      return;
    }

    loggingOutRef.current = false;

    const clearTimer = () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };

    const performLogout = async () => {
      if (loggingOutRef.current) {
        return;
      }
      loggingOutRef.current = true;
      clearTimer();

      try {
        await api.post<null>('/auth/logout');
      } catch (err) {
        // Sesi bisa saja sudah kedaluwarsa di server; state lokal tetap dibersihkan.
        if (!(err instanceof ApiError)) {
          // abaikan kegagalan jaringan saat auto logout
        }
      }

      queryClient.setQueryData(AUTH_QUERY_KEY, null);
      queryClient.removeQueries({ queryKey: ['bookings', 'active-hold'] });
      queryClient.removeQueries({ queryKey: ['me'] });
      queryClient.removeQueries({ queryKey: ['admin'] });
      clearAuthActivity();

      toast.info(
        `Anda telah logout otomatis karena tidak aktif selama ${Math.round(
          IDLE_TIMEOUT_MS / 60_000
        )} menit.`
      );

      if (pathnameRef.current !== '/login') {
        router.replace('/login?reason=idle');
      }
    };

    const scheduleLogout = (activityTimestamp: number) => {
      clearTimer();
      const remaining = IDLE_TIMEOUT_MS - (Date.now() - activityTimestamp);
      if (remaining <= 0) {
        void performLogout();
        return;
      }
      timeoutRef.current = window.setTimeout(() => {
        void performLogout();
      }, remaining);
    };

    const now = Date.now();
    const stored = readAuthActivity();

    if (stored !== null) {
      const normalized = Math.min(stored, now);
      if (now - normalized >= IDLE_TIMEOUT_MS) {
        void performLogout();
        return;
      }
      lastActivityRef.current = normalized;
    } else {
      lastActivityRef.current = now;
      markAuthActivity(now);
    }
    lastRecordedRef.current = now;
    scheduleLogout(lastActivityRef.current);

    const handleActivity = () => {
      const current = Date.now();
      if (current - lastRecordedRef.current < ACTIVITY_THROTTLE_MS) {
        return;
      }
      lastRecordedRef.current = current;
      lastActivityRef.current = current;
      markAuthActivity(current);
      scheduleLogout(current);
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== IDLE_ACTIVITY_STORAGE_KEY) {
        return;
      }
      if (event.newValue === null) {
        void performLogout();
        return;
      }

      const storedValue = Number(event.newValue);
      if (!Number.isFinite(storedValue)) {
        return;
      }

      const normalized = Math.min(storedValue, Date.now());
      if (Date.now() - normalized >= IDLE_TIMEOUT_MS) {
        void performLogout();
        return;
      }
      if (normalized > lastActivityRef.current) {
        lastActivityRef.current = normalized;
        lastRecordedRef.current = Date.now();
        scheduleLogout(normalized);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }

      const storedValue = readAuthActivity();
      if (storedValue === null) {
        return;
      }

      const normalized = Math.min(storedValue, Date.now());
      if (Date.now() - normalized >= IDLE_TIMEOUT_MS) {
        void performLogout();
        return;
      }
      if (normalized > lastActivityRef.current) {
        lastActivityRef.current = normalized;
        lastRecordedRef.current = Date.now();
        scheduleLogout(normalized);
      }
    };

    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, handleActivity, { passive: true });
    });
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearTimer();
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, handleActivity);
      });
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isLoading, queryClient, router, user]);

  return null;
}
