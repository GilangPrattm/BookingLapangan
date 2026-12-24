'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError, api } from '@/lib/api';
import { useCurrentUser } from '@/lib/auth-hooks';
import type { ActiveHoldResponse, HoldBookingGroup } from '@/types/api';

export interface GuestCartSlot {
  lapangan_id: number;
  nama_lapangan: string;
  tanggal: string;
  jadwal_waktu_id: number;
  jam: string;
  harga: number;
}

interface CartContextValue {
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  openDrawer: () => void;
  isAuthenticated: boolean;
  activeHold: ActiveHoldResponse | null;
  bookings: HoldBookingGroup[];
  guestItems: GuestCartSlot[];
  totalSlotsCount: number;
  grandTotalSewa: number;
  remainingSeconds: number;
  isMutating: boolean;
  holdSlot: (slot: GuestCartSlot) => Promise<boolean>;
  unholdSlot: (slot: {
    lapangan_id: number;
    tanggal: string;
    jadwal_waktu_id: number;
  }) => Promise<void>;
  cancelAllHold: () => Promise<void>;
  refreshHold: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);
const GUEST_STORAGE_KEY = 'sportfield_guest_slots';
const GUEST_EVENT_NAME = 'sportfield-guest-cart-change';
const EMPTY_GUEST_SLOTS: GuestCartSlot[] = [];

let cachedRawGuest: string | null = null;
let cachedParsedGuest: GuestCartSlot[] = EMPTY_GUEST_SLOTS;

function readGuestSlotsSnapshot(): GuestCartSlot[] {
  if (typeof window === 'undefined') {
    return EMPTY_GUEST_SLOTS;
  }
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw === cachedRawGuest) {
      return cachedParsedGuest;
    }
    cachedRawGuest = raw;
    if (!raw) {
      cachedParsedGuest = EMPTY_GUEST_SLOTS;
      return cachedParsedGuest;
    }
    const parsed = JSON.parse(raw) as GuestCartSlot[];
    cachedParsedGuest = Array.isArray(parsed) ? parsed : EMPTY_GUEST_SLOTS;
    return cachedParsedGuest;
  } catch {
    return EMPTY_GUEST_SLOTS;
  }
}

function subscribeGuestSlots(callback: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  window.addEventListener('storage', callback);
  window.addEventListener(GUEST_EVENT_NAME, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(GUEST_EVENT_NAME, callback);
  };
}

function writeGuestSlots(next: GuestCartSlot[]): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (next.length === 0) {
      window.localStorage.removeItem(GUEST_STORAGE_KEY);
      cachedRawGuest = null;
      cachedParsedGuest = EMPTY_GUEST_SLOTS;
    } else {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(GUEST_STORAGE_KEY, serialized);
      cachedRawGuest = serialized;
      cachedParsedGuest = next;
    }
    window.dispatchEvent(new Event(GUEST_EVENT_NAME));
  } catch {
    // Ignore storage quota errors
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  const isAuthenticated = Boolean(user);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [nowMs, setNowMs] = useState(0);

  const guestItems = useSyncExternalStore(
    subscribeGuestSlots,
    readGuestSlotsSnapshot,
    () => EMPTY_GUEST_SLOTS
  );

  const { data: activeHold } = useQuery<ActiveHoldResponse | null>({
    queryKey: ['bookings', 'active-hold'],
    queryFn: async () => {
      try {
        const res = await api.get<ActiveHoldResponse>('/bookings/active-hold');
        return res.data;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    enabled: isAuthenticated,
    staleTime: 10_000,
  });

  const expiredAtIso = activeHold?.expired_at ?? null;
  const bookingCount = activeHold?.bookings?.length ?? 0;

  // Tick timer hanya berjalan ketika ada active hold dari backend
  useEffect(() => {
    if (!expiredAtIso) {
      return;
    }

    const targetMs = new Date(expiredAtIso).getTime();
    let invalidated = false;

    const tick = () => {
      const current = Date.now();
      setNowMs(current);
      if (!invalidated && current >= targetMs && bookingCount > 0) {
        invalidated = true;
        queryClient.invalidateQueries({ queryKey: ['bookings', 'active-hold'] });
        queryClient.invalidateQueries({ queryKey: ['lapangan', 'slots'] });
      }
    };

    const initTimer = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);

    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, [bookingCount, expiredAtIso, queryClient]);

  const remainingSeconds = useMemo(() => {
    if (!expiredAtIso) {
      return 0;
    }
    if (nowMs === 0) {
      return Math.max(0, activeHold?.remaining_seconds ?? 0);
    }
    const targetMs = new Date(expiredAtIso).getTime();
    return Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  }, [activeHold?.remaining_seconds, expiredAtIso, nowMs]);

  const refreshHold = useCallback(async () => {
    await queryClient.invalidateQueries({
      queryKey: ['bookings', 'active-hold'],
    });
  }, [queryClient]);

  const holdSlot = useCallback(
    async (slot: GuestCartSlot): Promise<boolean> => {
      if (!isAuthenticated) {
        const exists = guestItems.some(
          (i) =>
            i.lapangan_id === slot.lapangan_id &&
            i.tanggal === slot.tanggal &&
            i.jadwal_waktu_id === slot.jadwal_waktu_id
        );
        if (!exists) {
          writeGuestSlots([...guestItems, slot]);
        }
        toast.info(
          'Slot ditambahkan ke preview keranjang. Silakan login agar slot terkunci 7 menit di server.'
        );
        setDrawerOpen(true);
        return false;
      }

      setIsMutating(true);
      try {
        const res = await api.post<ActiveHoldResponse>('/bookings/slots/hold', {
          lapangan_id: slot.lapangan_id,
          tanggal: slot.tanggal,
          jadwal_waktu_id: slot.jadwal_waktu_id,
        });
        setNowMs(Date.now());
        queryClient.setQueryData(['bookings', 'active-hold'], res.data);
        await queryClient.invalidateQueries({ queryKey: ['lapangan', 'slots'] });
        toast.success(`Slot ${slot.jam} dikunci untuk Anda selama 7 menit.`);
        return true;
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Gagal mengunci slot jadwal.';
        toast.error(msg);
        await queryClient.invalidateQueries({ queryKey: ['lapangan', 'slots'] });
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [guestItems, isAuthenticated, queryClient]
  );

  const unholdSlot = useCallback(
    async (slot: {
      lapangan_id: number;
      tanggal: string;
      jadwal_waktu_id: number;
    }) => {
      if (!isAuthenticated) {
        writeGuestSlots(
          guestItems.filter(
            (i) =>
              !(
                i.lapangan_id === slot.lapangan_id &&
                i.tanggal === slot.tanggal &&
                i.jadwal_waktu_id === slot.jadwal_waktu_id
              )
          )
        );
        return;
      }

      setIsMutating(true);
      try {
        const res = await api.post<ActiveHoldResponse>(
          '/bookings/slots/unhold',
          slot
        );
        queryClient.setQueryData(['bookings', 'active-hold'], res.data);
        await queryClient.invalidateQueries({ queryKey: ['lapangan', 'slots'] });
        toast.success('Slot dilepas dan tersedia kembali.');
      } catch (err) {
        toast.error(
          err instanceof ApiError ? err.message : 'Gagal melepas slot.'
        );
      } finally {
        setIsMutating(false);
      }
    },
    [guestItems, isAuthenticated, queryClient]
  );

  const cancelAllHold = useCallback(async () => {
    if (!isAuthenticated) {
      writeGuestSlots([]);
      return;
    }

    setIsMutating(true);
    try {
      await api.post('/bookings/hold/cancel', {});
      queryClient.setQueryData(['bookings', 'active-hold'], {
        bookings: [],
        grand_total_sewa: 0,
        expired_at: null,
        remaining_seconds: 0,
      });
      await queryClient.invalidateQueries({ queryKey: ['lapangan', 'slots'] });
      toast.success('Semua kunci slot Anda telah dilepas.');
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal membatalkan keranjang.'
      );
    } finally {
      setIsMutating(false);
    }
  }, [isAuthenticated, queryClient]);

  const bookings = useMemo(
    () => activeHold?.bookings ?? [],
    [activeHold?.bookings]
  );

  const totalSlotsCount = useMemo(() => {
    if (isAuthenticated) {
      return bookings.reduce((sum, b) => sum + b.slots.length, 0);
    }
    return guestItems.length;
  }, [bookings, guestItems.length, isAuthenticated]);

  const grandTotalSewa = useMemo(() => {
    if (isAuthenticated) {
      return activeHold?.grand_total_sewa ?? 0;
    }
    return guestItems.reduce((sum, item) => sum + item.harga, 0);
  }, [activeHold?.grand_total_sewa, guestItems, isAuthenticated]);

  const value = useMemo<CartContextValue>(
    () => ({
      drawerOpen,
      setDrawerOpen,
      openDrawer: () => setDrawerOpen(true),
      isAuthenticated,
      activeHold: activeHold ?? null,
      bookings,
      guestItems,
      totalSlotsCount,
      grandTotalSewa,
      remainingSeconds,
      isMutating,
      holdSlot,
      unholdSlot,
      cancelAllHold,
      refreshHold,
    }),
    [
      drawerOpen,
      isAuthenticated,
      activeHold,
      bookings,
      guestItems,
      totalSlotsCount,
      grandTotalSewa,
      remainingSeconds,
      isMutating,
      holdSlot,
      unholdSlot,
      cancelAllHold,
      refreshHold,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart harus dipakai di dalam CartProvider.');
  }
  return ctx;
}
