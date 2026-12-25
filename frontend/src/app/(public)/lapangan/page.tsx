'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from 'cn';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Crown,
  Lock,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Unlock,
} from 'lucide-react';
import {
  HoldCountdownBanner,
  SlotCard,
} from '@/components/booking/BookingShared';
import { PublicShell } from '@/components/layout/PublicShell';
import { MotionReveal } from '@/components/motion/MotionPrimitives';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { formatRupiah, formatTanggalIndo } from '@/lib/format';
import { useCart } from '@/stores/cart-context';
import type { CourtSlot, CourtSlotsResponse, Lapangan } from '@/types/api';

function buildSevenDayStrip(minDateIso: string | undefined): {
  iso: string;
  dayShort: string;
  dateNum: string;
  monthShort: string;
  label: string;
}[] {
  if (!minDateIso || minDateIso.length !== 10) {
    return [];
  }
  const base = new Date(`${minDateIso}T00:00:00`);
  if (Number.isNaN(base.getTime())) {
    return [];
  }

  return Array.from({ length: 8 }, (_, offset) => {
    const d = new Date(base);
    d.setDate(base.getDate() + offset);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const iso = `${yyyy}-${mm}-${dd}`;
    const dayShort = new Intl.DateTimeFormat('id-ID', {
      weekday: 'short',
    }).format(d);
    const monthShort = new Intl.DateTimeFormat('id-ID', {
      month: 'short',
    }).format(d);

    return {
      iso,
      dayShort,
      dateNum: String(d.getDate()),
      monthShort,
      label: offset === 0 ? 'Hari Ini' : offset === 1 ? 'Besok' : dayShort,
    };
  });
}

function LapanganBookingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCourtParam = Number(searchParams.get('court')) || null;
  const rawTanggalParam = searchParams.get('tanggal') ?? '';
  const initialDateParam = /^\d{4}-\d{2}-\d{2}$/.test(rawTanggalParam)
    ? rawTanggalParam
    : '';

  const [selectedCourtId, setSelectedCourtId] = useState<number | null>(
    initialCourtParam
  );
  const [selectedDate, setSelectedDate] = useState<string>(initialDateParam);
  const [busySlotId, setBusySlotId] = useState<number | null>(null);
  const [justLockedSlot, setJustLockedSlot] = useState<{
    slot: CourtSlot;
    lapanganNama: string;
    tanggal: string;
  } | null>(null);
  const [activeMineSlot, setActiveMineSlot] = useState<{
    slot: CourtSlot;
    lapanganId: number;
    tanggal: string;
  } | null>(null);

  const {
    isAuthenticated,
    totalSlotsCount,
    grandTotalSewa,
    remainingSeconds,
    openDrawer,
    holdSlot,
    unholdSlot,
  } = useCart();

  const { data: lapangans = [], isLoading: loadingCourts } = useQuery({
    queryKey: ['public', 'lapangan'],
    queryFn: async () => {
      const res = await api.get<Lapangan[]>('/lapangan');
      return res.data;
    },
    staleTime: 60_000,
  });

  const activeCourtId = selectedCourtId ?? lapangans[0]?.id ?? null;

  const {
    data: slotsData,
    isLoading: loadingSlots,
    isFetching: fetchingSlots,
    refetch: refetchSlots,
  } = useQuery({
    queryKey: ['lapangan', 'slots', activeCourtId, selectedDate || 'today'],
    queryFn: async () => {
      const query = selectedDate
        ? `?tanggal=${encodeURIComponent(selectedDate)}&mode=reguler`
        : '?mode=reguler';
      const res = await api.get<CourtSlotsResponse>(
        `/lapangan/${activeCourtId}/slots${query}`
      );
      return res.data;
    },
    enabled: activeCourtId !== null,
    refetchInterval: 15_000,
  });

  const effectiveDate = selectedDate || slotsData?.tanggal || '';
  const dateStrip = useMemo(
    () => buildSevenDayStrip(slotsData?.min_date),
    [slotsData?.min_date]
  );

  const currentCourt = lapangans.find((l) => l.id === activeCourtId);

  const handleSlotClick = async (slot: CourtSlot) => {
    if (!activeCourtId || !effectiveDate || !currentCourt) {
      return;
    }

    if (slot.status === 'hold_saya') {
      setActiveMineSlot({
        slot,
        lapanganId: activeCourtId,
        tanggal: effectiveDate,
      });
      return;
    }

    if (slot.status !== 'tersedia') {
      return;
    }

    setBusySlotId(slot.jadwal_waktu_id);
    const lockedOnServer = await holdSlot({
      lapangan_id: activeCourtId,
      nama_lapangan: currentCourt.nama_lapangan,
      tanggal: effectiveDate,
      jadwal_waktu_id: slot.jadwal_waktu_id,
      jam: slot.jam_display,
      harga: slot.harga,
    });
    setBusySlotId(null);

    if (lockedOnServer) {
      setJustLockedSlot({
        slot,
        lapanganNama: currentCourt.nama_lapangan,
        tanggal: effectiveDate,
      });
    }
  };

  return (
    <PublicShell>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-r from-[#0b63d6] via-[#0953b8] to-[#083e8c] py-10 text-white">
        <div className="sf-court-grid pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <Badge className="mb-2 bg-white/15 text-[#facc15] ring-1 ring-white/20">
              <Lock className="mr-1 h-3 w-3" />
              Kunci Jam Real-Time (Hold 7 Menit)
            </Badge>
            <h1 className="font-heading text-2xl font-extrabold sm:text-3xl">
              Pesan Lapangan Reguler
            </h1>
            <p className="mt-1 text-xs text-blue-100/90 sm:text-sm">
              Pilih lapangan dan tanggal (maksimal H+7). Begitu Anda klik jam
              tersedia, slot langsung dikunci agar tidak diambil user lain.
            </p>
          </div>

          <Button
            variant="vip"
            size="sm"
            render={<Link href="/member" />}
            className="self-start sm:self-center"
          >
            <Crown />
            Ingin Lebih Hemat? Jadi Member VIP
          </Button>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 pb-28 sm:px-6 lg:px-8">
        {/* Hold Countdown Banner jika user sedang memegang hold aktif */}
        {isAuthenticated && totalSlotsCount > 0 && remainingSeconds > 0 && (
          <HoldCountdownBanner
            remainingSeconds={remainingSeconds}
            label={`${totalSlotsCount} slot sedang dikunci untuk Anda`}
          />
        )}

        {/* Step 1: Pilih Lapangan */}
        <MotionReveal>
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-heading text-sm font-bold text-slate-900 sm:text-base">
                1. Pilih Lapangan
              </h2>
              <span className="text-xs text-slate-500">
                {lapangans.length} lapangan aktif
              </span>
            </div>

            {loadingCourts ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-20 rounded-2xl" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {lapangans.map((lap) => {
                  const selected = lap.id === activeCourtId;
                  return (
                    <motion.button
                      key={lap.id}
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setSelectedCourtId(lap.id)}
                      className={cn(
                        'flex cursor-pointer flex-col items-start justify-between rounded-2xl border p-4 text-left transition-all',
                        selected
                          ? 'border-[#0b63d6] bg-gradient-to-br from-[#e7f0ff] to-white shadow-sm ring-2 ring-[#0b63d6]/25'
                          : 'border-slate-200 bg-white hover:border-[#0b63d6]/40 hover:bg-slate-50'
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-heading text-sm font-bold text-slate-900">
                          {lap.nama_lapangan}
                        </span>
                        <Badge
                          variant={
                            lap.tipe.toLowerCase().includes('vip')
                              ? 'default'
                              : 'secondary'
                          }
                          className={cn(
                            'text-[10px]',
                            lap.tipe.toLowerCase().includes('vip') &&
                              'bg-[#facc15] font-bold text-slate-950'
                          )}
                        >
                          {lap.tipe}
                        </Badge>
                      </div>
                      <p className="mt-2 font-heading text-sm font-extrabold text-[#0b63d6]">
                        {formatRupiah(lap.harga_per_jam)}
                        <span className="text-[11px] font-medium text-slate-500">
                          /jam
                        </span>
                      </p>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>
        </MotionReveal>

        {/* Step 2: Pilih Tanggal (H+7 Strip) */}
        <MotionReveal delay={0.05}>
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-heading text-sm font-bold text-slate-900 sm:text-base">
                <CalendarDays className="h-4 w-4 text-[#0b63d6]" />
                2. Pilih Tanggal Main (Maksimal H+7)
              </h2>

              {slotsData?.min_date && slotsData?.max_date && (
                <DatePicker
                  value={effectiveDate}
                  min={slotsData.min_date}
                  max={slotsData.max_date}
                  onChange={setSelectedDate}
                  size="sm"
                  displayFormat="short"
                  align="end"
                  className="w-44"
                  aria-label="Pilih tanggal main"
                />
              )}
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {dateStrip.map((d) => {
                const active = d.iso === effectiveDate;
                return (
                  <motion.button
                    key={d.iso}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setSelectedDate(d.iso)}
                    className={cn(
                      'flex min-w-[78px] shrink-0 cursor-pointer flex-col items-center rounded-2xl border px-3 py-2.5 transition-all',
                      active
                        ? 'border-[#0b63d6] bg-[#0b63d6] text-white shadow-md shadow-blue-600/25'
                        : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-[#0b63d6]/40 hover:bg-[#e7f0ff]/50'
                    )}
                  >
                    <span
                      className={cn(
                        'text-[10px] font-semibold uppercase',
                        active ? 'text-blue-100' : 'text-slate-400'
                      )}
                    >
                      {d.label}
                    </span>
                    <span className="mt-0.5 font-heading text-lg font-extrabold leading-none">
                      {d.dateNum}
                    </span>
                    <span
                      className={cn(
                        'mt-0.5 text-[10px] font-medium',
                        active ? 'text-blue-100' : 'text-slate-500'
                      )}
                    >
                      {d.monthShort}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </MotionReveal>

        {/* Step 3: Grid Slot Jam */}
        <MotionReveal delay={0.1}>
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="flex items-center gap-2 font-heading text-sm font-bold text-slate-900 sm:text-base">
                  <Clock className="h-4 w-4 text-[#0b63d6]" />
                  3. Pilih Jam Tersedia —{' '}
                  <span className="text-[#0b63d6]">
                    {effectiveDate ? formatTanggalIndo(effectiveDate, true) : '...'}
                  </span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Klik jam hijau untuk langsung mengunci slot Anda.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {slotsData && (
                  <Badge variant="secondary" className="text-xs font-semibold">
                    {slotsData.available_count} Slot Tersedia
                  </Badge>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => refetchSlots()}
                  disabled={fetchingSlots}
                >
                  <RefreshCw
                    className={cn('h-3.5 w-3.5', fetchingSlots && 'animate-spin')}
                  />
                  Refresh
                </Button>
              </div>
            </div>

            {/* Legenda Status */}
            <div className="mb-5 flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full border border-emerald-400 bg-emerald-100" />
                Tersedia (Klik untuk kunci)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-[#0b63d6]" />
                Dikunci Anda
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-amber-300" />
                Sedang Dikunci Lain
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-slate-300" />
                Sudah Terpesan / Lewat
              </span>
            </div>

            {loadingSlots ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {Array.from({ length: 12 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 rounded-2xl" />
                ))}
              </div>
            ) : slotsData?.hari_status !== 'tersedia' ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                <p className="font-heading text-base font-bold text-slate-800">
                  {slotsData?.message || 'Jadwal belum tersedia pada tanggal ini.'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Silakan pilih tanggal atau lapangan lain.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {slotsData.slots.map((slot) => (
                  <SlotCard
                    key={slot.jadwal_detail_id}
                    slot={slot}
                    variant="reguler"
                    isBusy={busySlotId === slot.jadwal_waktu_id}
                    onClick={() => handleSlotClick(slot)}
                  />
                ))}
              </div>
            )}
          </div>
        </MotionReveal>
      </div>

      {/* Floating Bottom Bar saat keranjang berisi */}
      <AnimatePresence>
        {totalSlotsCount > 0 && (
          <motion.div
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-2xl backdrop-blur-md"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0b63d6] text-white shadow-sm">
                  <ShoppingBag className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-heading text-sm font-bold text-slate-900">
                    {totalSlotsCount} Slot Terpilih ·{' '}
                    <span className="text-[#0b63d6]">
                      {formatRupiah(grandTotalSewa)}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {isAuthenticated
                      ? 'Slot terkunci aman selama 7 menit di server.'
                      : 'Login untuk mengunci & menyelesaikan pembayaran.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={openDrawer}>
                  Lihat Keranjang
                </Button>
                <Button
                  size="default"
                  onClick={() =>
                    router.push(
                      isAuthenticated
                        ? '/checkout/produk-tambahan'
                        : '/login?redirect=/lapangan'
                    )
                  }
                >
                  {isAuthenticated ? 'Lanjut Checkout' : 'Login & Checkout'}
                  <ArrowRight className="group-hover/button:translate-x-1" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Konfirmasi Setelah Berhasil Kunci Slot */}
      <Dialog
        open={Boolean(justLockedSlot)}
        onOpenChange={(open) => {
          if (!open) setJustLockedSlot(null);
        }}
      >
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <DialogTitle className="font-heading text-lg font-bold">
              Slot Berhasil Dikunci 7 Menit!
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-slate-600">
              Jadwal <strong>{justLockedSlot?.slot.jam_display}</strong> di{' '}
              <strong>{justLockedSlot?.lapanganNama}</strong> (
              {justLockedSlot?.tanggal
                ? formatTanggalIndo(justLockedSlot.tanggal)
                : ''}
              ) kini aman dan tidak bisa dipilih pengguna lain.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setJustLockedSlot(null)}
              className="w-full sm:w-auto"
            >
              <Sparkles />
              Pilih Jam Lain
            </Button>
            <Button
              onClick={() => {
                setJustLockedSlot(null);
                router.push('/checkout/produk-tambahan');
              }}
              className="w-full sm:w-auto"
            >
              Langsung Checkout
              <ArrowRight />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Aksi untuk Slot yang Sudah Dikunci User Sendiri */}
      <Dialog
        open={Boolean(activeMineSlot)}
        onOpenChange={(open) => {
          if (!open) setActiveMineSlot(null);
        }}
      >
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold">
              Slot Ini Sedang Anda Kunci
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600">
              Jam <strong>{activeMineSlot?.slot.jam_display}</strong> sudah ada
              di keranjang Anda. Ingin melepas kuncinya atau lanjut bayar?
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button
              variant="destructive"
              onClick={async () => {
                if (!activeMineSlot) return;
                const target = activeMineSlot;
                setActiveMineSlot(null);
                setBusySlotId(target.slot.jadwal_waktu_id);
                await unholdSlot({
                  lapangan_id: target.lapanganId,
                  tanggal: target.tanggal,
                  jadwal_waktu_id: target.slot.jadwal_waktu_id,
                });
                setBusySlotId(null);
              }}
              className="w-full sm:w-auto"
            >
              <Unlock />
              Lepas Kunci Slot
            </Button>
            <Button
              onClick={() => {
                setActiveMineSlot(null);
                router.push('/checkout/produk-tambahan');
              }}
              className="w-full sm:w-auto"
            >
              Lanjut ke Checkout
              <ArrowRight />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PublicShell>
  );
}

export default function LapanganPage() {
  return (
    <Suspense
      fallback={
        <PublicShell>
          <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">
            Memuat jadwal lapangan...
          </div>
        </PublicShell>
      }
    >
      <LapanganBookingContent />
    </Suspense>
  );
}
