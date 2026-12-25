'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cn } from 'cn';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Crown,
  Lock,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import type { CourtSlot, CourtSlotsResponse, Lapangan } from '@/types/api';

interface HeroQuickBookingWidgetProps {
  lapangans: Lapangan[];
  isLoadingCourts: boolean;
}

function addDaysIso(baseIso: string, offset: number): string {
  const base = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(base.getTime())) {
    return baseIso;
  }
  base.setDate(base.getDate() + offset);
  const yyyy = base.getFullYear();
  const mm = String(base.getMonth() + 1).padStart(2, '0');
  const dd = String(base.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatShortDayMonth(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
  }).format(d);
}

export function HeroQuickBookingWidget({
  lapangans,
  isLoadingCourts,
}: HeroQuickBookingWidgetProps) {
  const [selectedCourtId, setSelectedCourtId] = useState<number | null>(null);
  const [dateOffset, setDateOffset] = useState<0 | 1 | 2>(0);
  const [baseMinDate, setBaseMinDate] = useState<string>('');
  const [pickedSlotId, setPickedSlotId] = useState<number | null>(null);

  const activeCourt =
    lapangans.find((l) => l.id === selectedCourtId) ?? lapangans[0] ?? null;

  const targetDateQuery = useMemo(() => {
    if (dateOffset === 0 || !baseMinDate) {
      return '';
    }
    return addDaysIso(baseMinDate, dateOffset);
  }, [baseMinDate, dateOffset]);

  const { data: slotsData, isLoading: loadingSlots } = useQuery({
    queryKey: [
      'public',
      'hero-slots',
      activeCourt?.id ?? 0,
      targetDateQuery || 'today',
    ],
    queryFn: async () => {
      const qs = targetDateQuery
        ? `?tanggal=${encodeURIComponent(targetDateQuery)}&mode=reguler`
        : '?mode=reguler';
      const res = await api.get<CourtSlotsResponse>(
        `/lapangan/${activeCourt?.id}/slots${qs}`
      );
      if (res.data.min_date && res.data.min_date !== baseMinDate) {
        setBaseMinDate(res.data.min_date);
      }
      return res.data;
    },
    enabled: Boolean(activeCourt?.id),
    staleTime: 20_000,
  });

  const effectiveDate = targetDateQuery || slotsData?.tanggal || baseMinDate;

  const dateChoices = useMemo(() => {
    const anchor = baseMinDate || slotsData?.min_date || '';
    const labels: Array<{ offset: 0 | 1 | 2; title: string }> = [
      { offset: 0, title: 'Hari Ini' },
      { offset: 1, title: 'Besok' },
      { offset: 2, title: 'Lusa' },
    ];
    return labels.map((item) => ({
      ...item,
      sub: anchor ? formatShortDayMonth(addDaysIso(anchor, item.offset)) : '—',
    }));
  }, [baseMinDate, slotsData?.min_date]);

  const visibleSlots = useMemo(() => {
    const all = slotsData?.slots ?? [];
    const upcoming = all.filter((s) => s.status !== 'lewat');
    if (upcoming.length > 0) {
      return upcoming.slice(0, 8);
    }
    return all.slice(-8);
  }, [slotsData?.slots]);

  const activePickedSlot: CourtSlot | null = useMemo(() => {
    if (!pickedSlotId) return null;
    return (
      visibleSlots.find(
        (s) => s.jadwal_waktu_id === pickedSlotId && s.status === 'tersedia'
      ) ?? null
    );
  }, [pickedSlotId, visibleSlots]);

  const bookingHref = activeCourt
    ? `/lapangan?court=${activeCourt.id}${effectiveDate ? `&tanggal=${encodeURIComponent(effectiveDate)}` : ''}`
    : '/lapangan';

  return (
    <div className="relative rounded-3xl border border-white/25 bg-white p-5 text-slate-900 shadow-2xl shadow-slate-950/35 sm:p-6">
      {/* Header Panel */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0b63d6]">
            <span className="sf-pulse-dot h-2 w-2 rounded-full bg-emerald-500" />
            Cek Jadwal Langsung
          </div>
          <h2 className="mt-0.5 font-heading text-base font-extrabold text-slate-900 sm:text-lg">
            Pilih Lapangan &amp; Jam Main
          </h2>
        </div>

        {slotsData && (
          <Badge
            className={cn(
              'font-bold',
              slotsData.available_count > 0
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
            )}
          >
            {slotsData.available_count > 0
              ? `${slotsData.available_count} Jam Kosong`
              : 'Penuh / Tutup'}
          </Badge>
        )}
      </div>

      {/* Pilihan Lapangan Tabs */}
      <div className="mt-4">
        <p className="mb-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
          1. Pilih Lapangan
        </p>
        {isLoadingCourts ? (
          <div className="grid grid-cols-2 gap-2">
            <Skeleton className="h-9 rounded-xl" />
            <Skeleton className="h-9 rounded-xl" />
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {lapangans.map((lap) => {
              const isSelected = activeCourt?.id === lap.id;
              const isVip = lap.tipe.toLowerCase().includes('vip');
              return (
                <button
                  key={lap.id}
                  type="button"
                  onClick={() => {
                    setSelectedCourtId(lap.id);
                    setPickedSlotId(null);
                  }}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all duration-200 active:scale-95',
                    isSelected
                      ? 'bg-[#0b63d6] text-white shadow-sm shadow-blue-600/25'
                      : 'bg-slate-100 text-slate-700 hover:bg-[#e7f0ff] hover:text-[#094ea8]'
                  )}
                >
                  {isVip && (
                    <Crown
                      className={cn(
                        'h-3.5 w-3.5 shrink-0',
                        isSelected ? 'text-[#facc15]' : 'text-[#d97706]'
                      )}
                    />
                  )}
                  <span>{lap.nama_lapangan}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Pilihan Hari Cepat */}
      <div className="mt-4">
        <p className="mb-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
          2. Pilih Tanggal Main
        </p>
        <div className="grid grid-cols-3 gap-2">
          {dateChoices.map((d) => {
            const active = dateOffset === d.offset;
            return (
              <button
                key={d.offset}
                type="button"
                onClick={() => {
                  setDateOffset(d.offset);
                  setPickedSlotId(null);
                }}
                className={cn(
                  'flex cursor-pointer flex-col items-center rounded-xl border px-2 py-2 text-center transition-all duration-200 active:scale-95',
                  active
                    ? 'border-[#0b63d6] bg-[#e7f0ff]/80 text-[#094ea8] shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-[#0b63d6]/40 hover:bg-slate-50'
                )}
              >
                <span className="text-xs font-bold">{d.title}</span>
                <span className="text-[10px] font-medium text-slate-500">
                  {d.sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Preview Slot Real-Time */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            3. Ketuk Jam Tersedia
          </p>
          <div className="flex items-center gap-2.5 text-[10px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Kosong
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-slate-300" />
              Penuh
            </span>
          </div>
        </div>

        {loadingSlots || isLoadingCourts ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : visibleSlots.length === 0 || slotsData?.hari_status === 'libur' ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-600">
            <p className="font-semibold">
              {slotsData?.message || 'Tidak ada jadwal tersedia di tanggal ini.'}
            </p>
            {dateOffset === 0 && (
              <button
                type="button"
                onClick={() => setDateOffset(1)}
                className="mt-2 cursor-pointer font-bold text-[#0b63d6] hover:underline"
              >
                Cek Jadwal Besok &rarr;
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {visibleSlots.map((slot) => {
              const isAvailable = slot.status === 'tersedia';
              const isMine = slot.status === 'hold_saya';
              const isPicked = activePickedSlot?.jadwal_waktu_id === slot.jadwal_waktu_id;
              const label =
                slot.status === 'tersedia'
                  ? formatRupiah(slot.harga)
                  : slot.status === 'hold_saya'
                    ? 'Dikunci Anda'
                    : slot.status === 'hold_orang_lain'
                      ? 'Sedang Dikunci'
                      : slot.status === 'dibooking'
                        ? 'Terpesan'
                        : 'Lewat';

              return (
                <button
                  key={slot.jadwal_waktu_id}
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => setPickedSlotId(slot.jadwal_waktu_id)}
                  className={cn(
                    'flex flex-col items-start rounded-xl border p-2.5 text-left transition-all duration-200',
                    isPicked
                      ? 'scale-[1.03] border-[#0b63d6] bg-[#0b63d6] text-white shadow-md shadow-blue-600/25'
                      : isAvailable
                        ? 'cursor-pointer border-emerald-200 bg-emerald-50/55 text-slate-800 hover:-translate-y-0.5 hover:border-[#0b63d6] hover:bg-[#e7f0ff]'
                        : isMine
                          ? 'border-[#facc15] bg-amber-50 text-amber-900'
                          : 'cursor-not-allowed border-slate-200 bg-slate-100/80 text-slate-400'
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="font-mono text-[11px] font-extrabold">
                      {slot.jam_display.split('-')[0].trim()}
                    </span>
                    {isPicked ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#facc15]" />
                    ) : !isAvailable ? (
                      <Lock className="h-3 w-3 opacity-60" />
                    ) : null}
                  </div>
                  <span
                    className={cn(
                      'mt-0.5 text-[10px] font-semibold',
                      isPicked
                        ? 'text-blue-100'
                        : isAvailable
                          ? 'text-emerald-700'
                          : 'text-slate-400'
                    )}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Info + Action CTA */}
      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/85 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {activePickedSlot ? (
            <>
              <p className="flex items-center gap-1 text-[11px] font-bold text-[#0b63d6]">
                <Sparkles className="h-3 w-3" />
                Siap Dikunci (Hold 7 Menit)
              </p>
              <p className="truncate font-heading text-xs font-extrabold text-slate-900">
                {activeCourt?.nama_lapangan} · {activePickedSlot.jam_display} ·{' '}
                {formatRupiah(activePickedSlot.harga)}
              </p>
            </>
          ) : (
            <>
              <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                <Clock className="h-3 w-3 text-[#0b63d6]" />
                Mulai dari{' '}
                <strong className="text-slate-900">
                  {activeCourt
                    ? `${formatRupiah(activeCourt.harga_per_jam)}/jam`
                    : '—'}
                </strong>
              </p>
              <p className="truncate text-[11px] text-slate-500">
                Member VIP mulai{' '}
                <strong className="text-[#b45309]">
                  {activeCourt
                    ? `${formatRupiah(activeCourt.harga_per_jam_member)}/jam`
                    : '—'}
                </strong>
              </p>
            </>
          )}
        </div>

        <Button
          size="sm"
          variant={activePickedSlot ? 'vip' : 'default'}
          render={<Link href={bookingHref} />}
          className="w-full shrink-0 sm:w-auto"
        >
          <CalendarDays className="h-3.5 w-3.5" />
          {activePickedSlot ? 'Kunci Jam Ini' : 'Buka Jadwal Penuh'}
          <ArrowRight className="group-hover/button:translate-x-1" />
        </Button>
      </div>
    </div>
  );
}
