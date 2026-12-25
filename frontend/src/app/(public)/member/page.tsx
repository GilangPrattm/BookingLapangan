'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from 'cn';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Crown,
  LogIn,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  HoldCountdownBanner,
  PaymentInstructionCard,
  SlotCard,
} from '@/components/booking/BookingShared';
import { PublicShell } from '@/components/layout/PublicShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, api } from '@/lib/api';
import { useCurrentUser } from '@/lib/auth-hooks';
import { formatRupiah, formatTanggalIndo, formatTanggalPendek } from '@/lib/format';
import type {
  CourtSlot,
  CourtSlotsResponse,
  Lapangan,
  MemberActiveHold,
  MemberStatusResponse,
} from '@/types/api';

const PACKAGES = [
  { bulan: 1 as const, sesi: 4, label: 'Paket 1 Bulan', desc: '4 Sesi (1x / minggu)' },
  { bulan: 2 as const, sesi: 8, label: 'Paket 2 Bulan', desc: '8 Sesi (boleh lintas bulan)' },
  { bulan: 3 as const, sesi: 12, label: 'Paket 3 Bulan', desc: '12 Sesi (boleh lintas bulan)' },
];

export default function MemberPage() {
  const queryClient = useQueryClient();
  const { data: user, isLoading: authLoading } = useCurrentUser();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedCourtId, setSelectedCourtId] = useState<number | null>(null);
  const [durasiBulan, setDurasiBulan] = useState<1 | 2 | 3>(1);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [busySlotId, setBusySlotId] = useState<number | null>(null);
  const [metode, setMetode] = useState<'qris' | 'bca' | 'mandiri'>('qris');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(0);

  const { data: lapangans = [], isLoading: loadingCourts } = useQuery({
    queryKey: ['public', 'lapangan'],
    queryFn: async () => {
      const res = await api.get<Lapangan[]>('/lapangan');
      return res.data;
    },
  });

  const { data: memberStatus, isLoading: loadingMemberStatus } = useQuery({
    queryKey: ['members', 'status'],
    queryFn: async () => {
      const res = await api.get<MemberStatusResponse>('/members/status');
      return res.data;
    },
    enabled: Boolean(user),
    staleTime: 10_000,
  });

  const activeHold: MemberActiveHold | null = memberStatus?.active_hold ?? null;
  const activeCourtId =
    activeHold?.lapangan_id ?? selectedCourtId ?? lapangans[0]?.id ?? null;
  const currentCourt = lapangans.find((l) => l.id === activeCourtId);
  const requiredQuota =
    PACKAGES.find((p) => p.bulan === durasiBulan)?.sesi ?? 4;

  // Tick timer 10 menit member hold secara aman di client
  const expiredAtIso = activeHold?.expired_at ?? null;
  const heldCount = activeHold?.slots?.length ?? 0;

  useEffect(() => {
    if (!expiredAtIso) return;
    const targetMs = new Date(expiredAtIso).getTime();
    let invalidated = false;

    const tick = () => {
      const current = Date.now();
      setNowMs(current);
      if (!invalidated && current >= targetMs && heldCount > 0) {
        invalidated = true;
        queryClient.invalidateQueries({ queryKey: ['members', 'status'] });
        queryClient.invalidateQueries({ queryKey: ['member', 'slots'] });
      }
    };

    const init = setTimeout(tick, 0);
    const interval = setInterval(tick, 1000);
    return () => {
      clearTimeout(init);
      clearInterval(interval);
    };
  }, [expiredAtIso, heldCount, queryClient]);

  const remainingSeconds = useMemo(() => {
    if (!expiredAtIso) return 0;
    if (nowMs === 0) return Math.max(0, activeHold?.remaining_seconds ?? 0);
    return Math.max(
      0,
      Math.floor((new Date(expiredAtIso).getTime() - nowMs) / 1000)
    );
  }, [activeHold?.remaining_seconds, expiredAtIso, nowMs]);

  const {
    data: slotsData,
    isLoading: loadingSlots,
    isFetching: fetchingSlots,
    refetch: refetchSlots,
  } = useQuery({
    queryKey: ['member', 'slots', activeCourtId, selectedDate || 'today'],
    queryFn: async () => {
      const q = selectedDate
        ? `?tanggal=${encodeURIComponent(selectedDate)}&mode=member`
        : '?mode=member';
      const res = await api.get<CourtSlotsResponse>(
        `/lapangan/${activeCourtId}/slots${q}`
      );
      return res.data;
    },
    enabled: activeCourtId !== null && Boolean(user) && step === 2,
    refetchInterval: 15_000,
  });

  const effectiveDate = selectedDate || slotsData?.tanggal || '';

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const shiftDateByDays = (days: number) => {
    const baseStr = effectiveDate || slotsData?.min_date;
    if (!baseStr) return;
    const d = new Date(`${baseStr}T00:00:00`);
    d.setDate(d.getDate() + days);
    const minStr = slotsData?.min_date;
    const nextIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (minStr && nextIso < minStr) {
      setSelectedDate(minStr);
      return;
    }
    setSelectedDate(nextIso);
  };

  const handleMemberSlotClick = async (slot: CourtSlot) => {
    if (!activeCourtId || !effectiveDate) return;

    if (slot.status === 'hold_saya') {
      setBusySlotId(slot.jadwal_waktu_id);
      try {
        await api.post<MemberActiveHold>('/members/slots/unhold', {
          lapangan_id: activeCourtId,
          tanggal: effectiveDate,
          jadwal_waktu_id: slot.jadwal_waktu_id,
        });
        await queryClient.invalidateQueries({ queryKey: ['members', 'status'] });
        await queryClient.invalidateQueries({ queryKey: ['member', 'slots'] });
        toast.success(`Slot ${slot.jam_display} dilepas.`);
      } catch (err) {
        toast.error(err instanceof ApiError ? err.message : 'Gagal melepas slot.');
      } finally {
        setBusySlotId(null);
      }
      return;
    }

    if (slot.status !== 'tersedia') return;

    if (heldCount >= requiredQuota) {
      toast.warning(
        `Paket ${durasiBulan} bulan maksimal ${requiredQuota} sesi. Lepas 1 slot atau naikkan paket.`
      );
      return;
    }

    setBusySlotId(slot.jadwal_waktu_id);
    try {
      await api.post<MemberActiveHold>('/members/slots/hold', {
        lapangan_id: activeCourtId,
        tanggal: effectiveDate,
        jadwal_waktu_id: slot.jadwal_waktu_id,
      });
      await queryClient.invalidateQueries({ queryKey: ['members', 'status'] });
      await queryClient.invalidateQueries({ queryKey: ['member', 'slots'] });
      toast.success(`Slot ${slot.jam_display} dikunci 10 menit!`);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal mengunci slot member.'
      );
    } finally {
      setBusySlotId(null);
    }
  };

  const handleResetHold = async () => {
    try {
      await api.post('/members/hold/reset', {});
      await queryClient.invalidateQueries({ queryKey: ['members', 'status'] });
      await queryClient.invalidateQueries({ queryKey: ['member', 'slots'] });
      toast.success('Semua kunci slot member direset.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal mereset slot.');
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(picked.type)) {
      toast.error('Format bukti transfer harus JPG, PNG, atau PDF.');
      return;
    }
    if (picked.size > 5 * 1024 * 1024) {
      toast.error('Ukuran file maksimal 5MB.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(picked);
    setPreviewUrl(
      picked.type.startsWith('image/') ? URL.createObjectURL(picked) : null
    );
  };

  const handleSubmitMember = async () => {
    if (!activeCourtId || !file) {
      toast.error('Mohon unggah bukti pembayaran terlebih dahulu.');
      return;
    }

    const fd = new FormData();
    fd.append('lapangan_id', String(activeCourtId));
    fd.append('durasi_bulan', String(durasiBulan));
    fd.append('metode_pembayaran', metode);
    fd.append('bukti_pembayaran', file);

    setIsSubmitting(true);
    try {
      const res = await api.post<{ kode_member: string }>('/members', fd);
      setSubmittedCode(res.data.kode_member);
      await queryClient.invalidateQueries({ queryKey: ['members', 'status'] });
      await queryClient.invalidateQueries({ queryKey: ['me', 'members'] });
      toast.success('Pendaftaran Member VIP berhasil dikirim!');
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Gagal mengirim pendaftaran member.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const isBlockedMember =
    memberStatus?.status === 'aktif' || memberStatus?.status === 'pending';

  return (
    <PublicShell>
      {/* Hero VIP Amber / Gold */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-amber-950 to-[#92400e] py-14 text-white">
        <div className="sf-court-grid pointer-events-none absolute inset-0 opacity-35" />
        <div className="sf-animate-float pointer-events-none absolute -top-20 -right-20 h-72 w-72 rounded-full bg-[#facc15]/25 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge className="mb-3 bg-gradient-to-r from-[#facc15] to-[#f59e0b] font-bold text-slate-950">
            <Crown className="mr-1 h-3.5 w-3.5" />
            Membership VIP Eksklusif
          </Badge>
          <h1 className="font-heading text-3xl font-extrabold sm:text-4xl">
            Langganan Member{' '}
            <span className="text-[#facc15]">Hemat & Prioritas</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-amber-100/90">
            Nikmati tarif khusus member per jam, jadwal lintas bulan (1x per
            minggu), kunci slot 10 menit saat memilih, dan kuota ubah jadwal
            3x dalam masa aktif paket.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {submittedCode ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mx-auto max-w-xl rounded-3xl border-2 border-amber-300 bg-white p-8 text-center shadow-lg"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-100 text-[#d97706]">
              <Crown className="h-9 w-9" />
            </div>
            <h2 className="mt-4 font-heading text-2xl font-extrabold text-slate-900">
              Pendaftaran Member VIP Terkirim!
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Kode Member Anda:{' '}
              <strong className="font-mono text-[#d97706]">
                {submittedCode}
              </strong>
              . Setelah Admin memvalidasi pembayaran, badge VIP & kartu QR Anda
              langsung aktif.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button variant="vip" render={<Link href="/riwayat" />}>
                Lihat Status di Riwayat
              </Button>
              <Button variant="outline" render={<Link href="/dashboard" />}>
                Ke Dashboard
              </Button>
            </div>
          </motion.div>
        ) : !authLoading && !user ? (
          <div className="rounded-3xl border-2 border-dashed border-amber-300 bg-amber-50/40 p-10 text-center">
            <Crown className="mx-auto h-10 w-10 text-[#d97706]" />
            <h2 className="mt-3 font-heading text-xl font-bold text-slate-900">
              Masuk untuk Memulai Pendaftaran Member VIP
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
              Akun diperlukan agar setiap slot yang Anda klik di kalender member
              langsung terkunci atas nama Anda selama 10 menit.
            </p>
            <Button
              variant="vip"
              size="lg"
              className="mt-5"
              render={<Link href="/login?redirect=/member" />}
            >
              <LogIn />
              Login Sekarang
            </Button>
          </div>
        ) : loadingMemberStatus ? (
          <Skeleton className="h-64 rounded-3xl" />
        ) : isBlockedMember && memberStatus?.member ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 to-white p-7 shadow-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#facc15] to-[#d97706] text-slate-950 shadow-sm">
                  <Crown className="h-6 w-6" />
                </span>
                <div>
                  <Badge className="bg-[#facc15] font-bold text-slate-950">
                    {memberStatus.status === 'aktif'
                      ? 'MEMBER VIP AKTIF'
                      : 'MENUNGGU VERIFIKASI ADMIN'}
                  </Badge>
                  <h2 className="mt-1 font-heading text-xl font-extrabold text-slate-900">
                    {memberStatus.member.kode_member} —{' '}
                    {memberStatus.member.nama_lapangan}
                  </h2>
                </div>
              </div>

              <div className="flex gap-2">
                <Button variant="vip" render={<Link href="/riwayat" />}>
                  Kelola & Ubah Jadwal Member
                </Button>
              </div>
            </div>

            <p className="mt-4 text-xs text-slate-600">
              Anda tidak dapat mendaftar paket member baru sementara paket{' '}
              <strong>{memberStatus.member.durasi_bulan} bulan</strong> (
              {formatTanggalPendek(memberStatus.member.tanggal_mulai)} –{' '}
              {formatTanggalPendek(memberStatus.member.tanggal_berakhir)}) masih
              berstatus <strong>{memberStatus.status}</strong>.
            </p>
          </motion.div>
        ) : (
          <div className="space-y-6">
            {/* Stepper 4 Langkah */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                { num: 1 as const, label: 'Paket & Court' },
                { num: 2 as const, label: 'Pilih Jadwal Slot' },
                { num: 3 as const, label: 'Review & Metode' },
                { num: 4 as const, label: 'Upload Bukti' },
              ].map((s) => {
                const active = step === s.num;
                const done = step > s.num;
                return (
                  <div
                    key={s.num}
                    className={cn(
                      'flex items-center gap-2.5 rounded-2xl border p-3 text-xs font-semibold transition-all',
                      active
                        ? 'border-[#d97706] bg-amber-50 text-[#b45309] shadow-xs ring-2 ring-[#facc15]/40'
                        : done
                          ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700'
                          : 'border-slate-200 bg-white text-slate-500'
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-xl font-heading text-xs font-extrabold',
                        active
                          ? 'bg-[#d97706] text-white'
                          : done
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                      )}
                    >
                      {done ? '✓' : s.num}
                    </span>
                    <span className="truncate">{s.label}</span>
                  </div>
                );
              })}
            </div>

            {heldCount > 0 && remainingSeconds > 0 && (
              <HoldCountdownBanner
                remainingSeconds={remainingSeconds}
                variant="member"
                label={`Kunci Slot Member Aktif (${heldCount}/${requiredQuota} sesi)`}
              />
            )}

            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs"
                >
                  <div>
                    <h2 className="font-heading text-lg font-bold text-slate-900">
                      1A. Pilih Lapangan Member
                    </h2>
                    {loadingCourts ? (
                      <Skeleton className="mt-3 h-24 rounded-2xl" />
                    ) : (
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {lapangans.map((lap) => {
                          const selected = lap.id === activeCourtId;
                          return (
                            <motion.button
                              key={lap.id}
                              type="button"
                              whileHover={{ y: -2 }}
                              whileTap={{ scale: 0.97 }}
                              disabled={
                                Boolean(activeHold?.lapangan_id) &&
                                activeHold?.lapangan_id !== lap.id
                              }
                              onClick={() => setSelectedCourtId(lap.id)}
                              className={cn(
                                'flex cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50',
                                selected
                                  ? 'border-[#d97706] bg-amber-50/70 ring-2 ring-[#facc15]/50'
                                  : 'border-slate-200 bg-white hover:border-amber-300'
                              )}
                            >
                              <span className="font-heading text-sm font-bold text-slate-900">
                                {lap.nama_lapangan}
                              </span>
                              <span className="mt-1 font-heading text-base font-extrabold text-[#d97706]">
                                {formatRupiah(lap.harga_per_jam_member)}
                                <span className="text-[11px] font-medium text-slate-500">
                                  /sesi
                                </span>
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <h2 className="font-heading text-lg font-bold text-slate-900">
                      1B. Pilih Durasi Paket
                    </h2>
                    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
                      {PACKAGES.map((pkg) => {
                        const selected = durasiBulan === pkg.bulan;
                        const estTotal =
                          (currentCourt?.harga_per_jam_member ?? 0) * pkg.sesi;
                        return (
                          <motion.button
                            key={pkg.bulan}
                            type="button"
                            whileHover={{ y: -3 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => setDurasiBulan(pkg.bulan)}
                            className={cn(
                              'flex cursor-pointer flex-col items-start rounded-2xl border p-5 text-left transition-all',
                              selected
                                ? 'border-[#d97706] bg-gradient-to-br from-amber-50 to-yellow-50/80 shadow-sm ring-2 ring-[#facc15]/50'
                                : 'border-slate-200 bg-white hover:border-amber-300'
                            )}
                          >
                            <Badge className="mb-2 bg-[#facc15] font-bold text-slate-950">
                              {pkg.sesi} Sesi
                            </Badge>
                            <span className="font-heading text-base font-extrabold text-slate-900">
                              {pkg.label}
                            </span>
                            <span className="text-xs text-slate-500">
                              {pkg.desc}
                            </span>
                            <span className="mt-3 font-heading text-lg font-extrabold text-[#d97706]">
                              {formatRupiah(estTotal)}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      variant="vip"
                      size="lg"
                      onClick={() => setStep(2)}
                      disabled={!activeCourtId}
                    >
                      Lanjut Pilih Jadwal ({requiredQuota} Sesi)
                      <ArrowRight />
                    </Button>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                >
                  <div className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                      <div>
                        <h2 className="font-heading text-base font-bold text-slate-900">
                          Pilih Tanggal & Jam Member ({currentCourt?.nama_lapangan})
                        </h2>
                        <p className="text-xs text-slate-500">
                          Maksimal 1 sesi per minggu ISO. Paket 2–3 bulan bebas
                          lintas bulan!
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => shiftDateByDays(7)}
                        >
                          +1 Minggu
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => shiftDateByDays(30)}
                        >
                          +1 Bulan
                        </Button>
                        <DatePicker
                          value={effectiveDate}
                          min={slotsData?.min_date}
                          onChange={setSelectedDate}
                          tone="vip"
                          size="sm"
                          displayFormat="short"
                          align="end"
                          className="w-44"
                          aria-label="Pilih tanggal jadwal member"
                        />
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => refetchSlots()}
                        >
                          <RefreshCw
                            className={cn(
                              'h-3.5 w-3.5',
                              fetchingSlots && 'animate-spin'
                            )}
                          />
                        </Button>
                      </div>
                    </div>

                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#b45309]">
                      <CalendarDays className="h-4 w-4" />
                      {effectiveDate ? formatTanggalIndo(effectiveDate, true) : '...'}
                    </p>

                    {loadingSlots ? (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                        {Array.from({ length: 8 }).map((_, i) => (
                          <Skeleton key={i} className="h-20 rounded-2xl" />
                        ))}
                      </div>
                    ) : slotsData?.hari_status !== 'tersedia' ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-600">
                        {slotsData?.message || 'Jadwal tidak tersedia.'}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                        {slotsData.slots.map((slot) => (
                          <SlotCard
                            key={slot.jadwal_detail_id}
                            slot={slot}
                            variant="member"
                            isBusy={busySlotId === slot.jadwal_waktu_id}
                            onClick={() => handleMemberSlotClick(slot)}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Keranjang Sesi Member */}
                  <div className="space-y-4 rounded-3xl border border-amber-200 bg-white p-5 shadow-xs lg:col-span-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-heading text-sm font-bold text-slate-900">
                        Slot Terkunci ({heldCount}/{requiredQuota})
                      </h3>
                      {heldCount > 0 && (
                        <button
                          type="button"
                          onClick={handleResetHold}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Reset
                        </button>
                      )}
                    </div>

                    <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                      {heldCount === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-400">
                          Klik slot di samping untuk mengunci jadwal member Anda.
                        </div>
                      ) : (
                        activeHold?.slots.map((s) => (
                          <div
                            key={s.jadwal_detail_id}
                            className="sf-animate-pop flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-slate-900">
                                {formatTanggalPendek(s.tanggal)}
                              </p>
                              <p className="font-mono text-[11px] text-[#b45309]">
                                {s.jam_display}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await api.post('/members/slots/unhold', {
                                  lapangan_id: activeCourtId,
                                  tanggal: s.tanggal,
                                  jadwal_waktu_id: s.jadwal_waktu_id,
                                });
                                await queryClient.invalidateQueries({
                                  queryKey: ['members', 'status'],
                                });
                                await queryClient.invalidateQueries({
                                  queryKey: ['member', 'slots'],
                                });
                              }}
                              className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="border-t border-slate-100 pt-3">
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>Estimasi Total Paket</span>
                        <span className="font-heading text-base font-extrabold text-[#d97706]">
                          {formatRupiah(activeHold?.estimated_total ?? 0)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <Button
                        variant="vip"
                        disabled={heldCount !== requiredQuota}
                        onClick={() => setStep(3)}
                      >
                        Lanjut Review ({heldCount}/{requiredQuota})
                        <ArrowRight />
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setStep(1)}>
                        <ArrowLeft />
                        Ubah Paket
                      </Button>
                    </div>
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step3"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-lg font-bold text-slate-900">
                      3. Review Jadwal & Metode Pembayaran
                    </h2>
                    <Badge className="bg-[#facc15] font-bold text-slate-950">
                      {requiredQuota} Sesi · {formatRupiah(activeHold?.estimated_total ?? 0)}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4">
                    {activeHold?.slots.map((s, i) => (
                      <div
                        key={s.jadwal_detail_id}
                        className="rounded-2xl border border-amber-200 bg-amber-50/50 p-3 text-xs"
                      >
                        <p className="font-bold text-[#b45309]">Sesi #{i + 1}</p>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {formatTanggalPendek(s.tanggal)}
                        </p>
                        <p className="font-mono text-[11px] text-slate-600">
                          {s.jam_display}
                        </p>
                      </div>
                    ))}
                  </div>

                  <PaymentInstructionCard method={metode} onSelect={setMetode} />

                  <div className="flex justify-between">
                    <Button variant="outline" onClick={() => setStep(2)}>
                      <ArrowLeft />
                      Kembali ke Jadwal
                    </Button>
                    <Button variant="vip" size="lg" onClick={() => setStep(4)}>
                      Lanjut Upload Bukti
                      <ArrowRight />
                    </Button>
                  </div>
                </motion.div>
              )}

              {step === 4 && (
                <motion.div
                  key="step4"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-heading text-lg font-bold text-slate-900">
                        4. Upload Bukti Pembayaran Member VIP
                      </h2>
                      <p className="text-xs text-slate-500">
                        Total transfer:{' '}
                        <strong className="text-[#d97706]">
                          {formatRupiah(activeHold?.estimated_total ?? 0)}
                        </strong>{' '}
                        via {metode.toUpperCase()}
                      </p>
                    </div>
                    <Sparkles className="h-6 w-6 text-[#d97706]" />
                  </div>

                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/35 p-7 text-center transition hover:border-[#d97706]">
                    <Upload className="h-8 w-8 text-[#d97706]" />
                    <span className="mt-2 text-sm font-semibold text-slate-800">
                      {file ? file.name : 'Klik untuk pilih file bukti transfer'}
                    </span>
                    <span className="mt-1 text-xs text-slate-500">
                      JPG, PNG, atau PDF maksimal 5MB
                    </span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.pdf"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>

                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt="Preview bukti transfer member"
                      className="max-h-60 rounded-2xl border object-contain"
                    />
                  )}

                  <div className="flex justify-between">
                    <Button variant="outline" onClick={() => setStep(3)}>
                      <ArrowLeft />
                      Kembali
                    </Button>
                    <Button
                      variant="vip"
                      size="lg"
                      loading={isSubmitting}
                      loadingText="Mengirim Pendaftaran..."
                      disabled={!file}
                      onClick={handleSubmitMember}
                    >
                      <Send />
                      Kirim Pendaftaran Member VIP
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </PublicShell>
  );
}
