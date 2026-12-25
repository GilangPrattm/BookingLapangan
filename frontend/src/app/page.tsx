'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { cn } from 'cn';
import {
  ArrowRight,
  CalendarCheck,
  Car,
  CheckCircle2,
  Clock,
  Coffee,
  Crown,
  Droplets,
  Lock,
  ShieldCheck,
  ShowerHead,
  Sparkles,
  Star,
  Trophy,
  Wifi,
  Zap,
} from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import {
  MotionReveal,
  MotionStaggerGrid,
  MotionStaggerItem,
  SPRING_TRANSITION,
} from '@/components/motion/MotionPrimitives';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import type { PublicHomeData } from '@/types/api';

function resolveFacilityIcon(iconKey: string) {
  const normalized = iconKey.toLowerCase();
  if (normalized.includes('wifi')) return Wifi;
  if (normalized.includes('car') || normalized.includes('parkir')) return Car;
  if (
    normalized.includes('shower') ||
    normalized.includes('mandi') ||
    normalized.includes('toilet')
  ) {
    return ShowerHead;
  }
  if (
    normalized.includes('coffee') ||
    normalized.includes('kantin') ||
    normalized.includes('minum')
  ) {
    return Coffee;
  }
  if (
    normalized.includes('air') ||
    normalized.includes('ac') ||
    normalized.includes('sejuk')
  ) {
    return Droplets;
  }
  if (
    normalized.includes('lock') ||
    normalized.includes('aman') ||
    normalized.includes('loker')
  ) {
    return ShieldCheck;
  }
  return Sparkles;
}

function getCourtGridSpan(idx: number, total: number): string {
  if (total === 1) return 'md:col-span-12';
  if (idx === 0) return 'md:col-span-12 lg:col-span-7';
  if (idx === 1) return 'md:col-span-6 lg:col-span-5';

  const remainingAfterLead = total - 2;
  if (remainingAfterLead === 1) return 'md:col-span-6 lg:col-span-12';
  if (remainingAfterLead === 2) return 'md:col-span-6 lg:col-span-6';

  const rel = idx - 2;
  const isOddLast =
    idx === total - 1 && remainingAfterLead % 2 === 1;
  if (isOddLast) return 'md:col-span-12';
  return rel % 4 === 0 || rel % 4 === 3
    ? 'md:col-span-6 lg:col-span-7'
    : 'md:col-span-6 lg:col-span-5';
}

function getFacilityGridSpan(idx: number, total: number): string {
  const isOddLast = idx === total - 1 && total % 2 === 1;
  if (isOddLast) return 'md:col-span-12';
  return idx % 4 === 0 || idx % 4 === 3
    ? 'md:col-span-7'
    : 'md:col-span-5';
}

export default function HomePage() {
  const { data, isLoading } = useQuery({
    queryKey: ['public', 'home'],
    queryFn: async () => {
      const res = await api.get<PublicHomeData>('/public/home');
      return res.data;
    },
    staleTime: 60_000,
  });

  const webConfig = data?.web_config;
  const lapangans = data?.lapangans ?? [];
  const fasilitas = data?.fasilitas ?? [];
  const testimoni = data?.testimoni ?? [];
  const faqs = data?.faqs ?? [];

  return (
    <PublicShell>
      {/* 1. HERO SECTION (Biru SportField + Gold Highlights, Komposisi Asimetris) */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0b63d6] via-[#094ea8] to-[#07377d] py-[clamp(3.75rem,7vw,5.75rem)] text-white">
        <div className="sf-court-grid pointer-events-none absolute inset-0 opacity-75" />
        <div className="sf-animate-float pointer-events-none absolute -top-24 -right-20 h-80 w-80 rounded-full bg-[#facc15]/20 blur-3xl" />
        <div className="sf-animate-float-reverse pointer-events-none absolute -bottom-24 -left-20 h-80 w-80 rounded-full bg-sky-300/20 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={SPRING_TRANSITION}
              className="inline-flex items-center gap-2 rounded-full bg-white/12 px-4 py-1.5 text-xs font-semibold text-[#facc15] ring-1 ring-white/20 backdrop-blur-xs"
            >
              <span className="sf-pulse-dot h-2 w-2 rounded-full bg-[#facc15]" />
              Jadwal Real-Time &amp; Kunci Slot Otomatis
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING_TRANSITION, delay: 0.08 }}
              className="font-heading text-[clamp(2.25rem,4.6vw,3.5rem)] leading-[1.12] font-extrabold tracking-tight"
            >
              Pesan Lapangan Badminton Tanpa Ribet,{' '}
              <span className="text-[#facc15]">Langsung Kunci Jam Mainmu.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING_TRANSITION, delay: 0.16 }}
              className="max-w-[65ch] text-sm leading-[1.6] text-blue-100/90 sm:text-base"
            >
              Pilih lapangan favorit, klik jam yang Anda mau—sistem langsung
              mengunci slot agar tidak diambil pemain lain. Bayar DP 50% atau
              Lunas langsung lewat QRIS &amp; transfer bank.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING_TRANSITION, delay: 0.24 }}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <Button size="lg" variant="vip" render={<Link href="/lapangan" />}>
                <CalendarCheck />
                Pesan Lapangan Sekarang
                <ArrowRight className="group-hover/button:translate-x-1" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-amber-300/45 bg-white/10 text-white backdrop-blur-xs hover:bg-white hover:text-[#094ea8]"
                render={<Link href="/member" />}
              >
                <Crown className="text-[#facc15]" />
                Gabung Member VIP
              </Button>
            </motion.div>

            {/* Statistik Dinamis */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING_TRANSITION, delay: 0.32 }}
              className="grid grid-cols-2 gap-3 pt-4 sm:grid-cols-4"
            >
              {[
                {
                  label: 'Lapangan Aktif',
                  value: webConfig ? `${webConfig.total_lapangan} Court` : '4 Court',
                },
                {
                  label: 'Operasional',
                  value: webConfig?.jam_operasional?.includes('07')
                    ? '07:00 – 23:00'
                    : webConfig?.jam_operasional ?? '07:00 – 23:00',
                },
                {
                  label: 'Minimal DP',
                  value: `${webConfig?.min_dp_persen ?? 50}%`,
                },
                {
                  label: 'Kunci Slot',
                  value: '7 Menit Hold',
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15 backdrop-blur-xs"
                >
                  <p className="text-[11px] font-medium text-blue-100/80">
                    {stat.label}
                  </p>
                  <p className="mt-0.5 font-heading text-sm font-extrabold text-white sm:text-base">
                    {stat.value}
                  </p>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Kanan: Interactive Mock Court Status Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ ...SPRING_TRANSITION, delay: 0.2 }}
            className="lg:col-span-5"
          >
            <div className="sf-animate-float relative rounded-3xl border border-white/20 bg-white/12 p-5 shadow-2xl backdrop-blur-md">
              <div className="flex items-center justify-between border-b border-white/15 pb-3.5">
                <div>
                  <p className="text-xs font-semibold text-blue-100/80">
                    Simulasi Kunci Jadwal Real-Time
                  </p>
                  <p className="font-heading text-base font-bold text-white">
                    Lapangan 1 · Lantai Karpet Vinyl
                  </p>
                </div>
                <Badge className="bg-[#facc15] font-bold text-slate-950">
                  VIP Court
                </Badge>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {[
                  { jam: '18:00 - 19:00', status: 'Tersedia', mine: false, booked: false },
                  { jam: '19:00 - 20:00', status: 'Dikunci Anda', mine: true, booked: false },
                  { jam: '20:00 - 21:00', status: 'Terpesan', mine: false, booked: true },
                  { jam: '21:00 - 22:00', status: 'Tersedia', mine: false, booked: false },
                ].map((slot) => (
                  <div
                    key={slot.jam}
                    className={cn(
                      'rounded-2xl border p-3 transition-transform duration-200 hover:scale-[1.03]',
                      slot.mine
                        ? 'border-[#facc15] bg-[#facc15] text-slate-950 shadow-lg'
                        : slot.booked
                          ? 'border-white/10 bg-white/5 text-blue-200/50'
                          : 'border-white/25 bg-white/15 text-white'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold">
                        {slot.jam}
                      </span>
                      {slot.mine && <Lock className="h-3.5 w-3.5" />}
                    </div>
                    <p
                      className={cn(
                        'mt-1 text-[11px] font-semibold',
                        slot.mine ? 'text-slate-900' : 'text-blue-100/80'
                      )}
                    >
                      {slot.status}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-950/35 px-4 py-2.5 text-xs">
                <span className="flex items-center gap-1.5 text-blue-100">
                  <Zap className="h-3.5 w-3.5 text-[#facc15]" />
                  Anti Double Booking Transaction
                </span>
                <span className="font-mono font-bold text-[#facc15]">
                  06:58
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. DAFTAR LAPANGAN AKTIF (Bento Asimetris 12 Kolom) */}
      <section className="mx-auto max-w-7xl px-4 py-[clamp(3.5rem,7vw,5.5rem)] sm:px-6 lg:px-8">
        <MotionReveal className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge className="mb-2 bg-[#e7f0ff] text-[#094ea8]">
              Arena Kami
            </Badge>
            <h2 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Pilihan Lapangan Terbaik
            </h2>
            <p className="mt-1.5 max-w-[72ch] text-sm leading-[1.6] text-slate-500">
              Permukaan standar turnamen, pencahayaan anti-silau, dan harga
              lebih hemat bagi Member VIP.
            </p>
          </div>
          <Button variant="outline" render={<Link href="/lapangan" />}>
            Lihat Semua Jadwal
            <ArrowRight className="group-hover/button:translate-x-1" />
          </Button>
        </MotionReveal>

        {isLoading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-12">
            <Skeleton className="h-80 rounded-3xl md:col-span-12 lg:col-span-7" />
            <Skeleton className="h-80 rounded-3xl md:col-span-6 lg:col-span-5" />
            <Skeleton className="h-76 rounded-3xl md:col-span-6" />
            <Skeleton className="h-76 rounded-3xl md:col-span-12 lg:col-span-6" />
          </div>
        ) : (
          <MotionStaggerGrid
            stagger={0.12}
            className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-12"
          >
            {lapangans.map((lap, idx) => {
              const isVipCourt = lap.tipe.toLowerCase().includes('vip');
              const isFeatured = idx === 0 && lapangans.length > 1;
              const colSpan = getCourtGridSpan(idx, lapangans.length);

              return (
                <MotionStaggerItem key={lap.id} className={colSpan}>
                  <div
                    className={cn(
                      'sf-card-interactive group flex h-full overflow-hidden rounded-3xl border border-slate-200/80 bg-white',
                      isFeatured
                        ? 'flex-col sm:grid sm:grid-cols-12'
                        : 'flex-col'
                    )}
                  >
                    <div
                      className={cn(
                        'relative overflow-hidden bg-gradient-to-br from-[#0b63d6] to-[#094ea8]',
                        isFeatured
                          ? 'h-52 sm:col-span-5 sm:h-full sm:min-h-72'
                          : 'h-48'
                      )}
                    >
                      {lap.foto ? (
                        <img
                          src={lap.foto}
                          alt={lap.nama_lapangan}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="sf-court-grid flex h-full w-full flex-col items-center justify-center p-4 text-white">
                          <Trophy className="h-10 w-10 text-[#facc15] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" />
                          <span className="mt-2 font-heading text-sm font-bold text-blue-100">
                            {lap.nama_lapangan}
                          </span>
                        </div>
                      )}
                      <Badge
                        className={cn(
                          'absolute top-3 left-3 font-bold shadow-sm',
                          isVipCourt
                            ? 'bg-gradient-to-r from-[#facc15] to-[#f59e0b] text-slate-950'
                            : 'bg-white/95 text-[#094ea8]'
                        )}
                      >
                        {lap.tipe}
                      </Badge>
                    </div>

                    <div
                      className={cn(
                        'flex flex-1 flex-col p-6',
                        isFeatured && 'sm:col-span-7 sm:justify-between'
                      )}
                    >
                      <div>
                        {isFeatured && (
                          <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-[#e7f0ff] px-2.5 py-0.5 text-[11px] font-bold text-[#094ea8]">
                            <Sparkles className="h-3 w-3" />
                            Pilihan Favorit Pemain
                          </span>
                        )}
                        <h3 className="font-heading text-lg font-bold text-slate-900 sm:text-xl">
                          {lap.nama_lapangan}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 max-w-[72ch] text-xs leading-[1.6] text-slate-500 sm:text-sm">
                          {lap.deskripsi ||
                            'Lapangan badminton indoor nyaman dengan sirkulasi udara sejuk.'}
                        </p>
                      </div>

                      <div className="mt-5">
                        <div className="space-y-1.5 rounded-2xl bg-slate-50 p-3.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500">Tarif Reguler</span>
                            <span className="font-mono font-bold text-[#0b63d6]">
                              {formatRupiah(lap.harga_per_jam)}/jam
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-1 font-medium text-[#b45309]">
                              <Crown className="h-3 w-3 text-[#d97706]" />
                              Member VIP
                            </span>
                            <span className="font-mono font-bold text-[#d97706]">
                              {formatRupiah(lap.harga_per_jam_member)}/jam
                            </span>
                          </div>
                        </div>

                        <Button
                          className="mt-4 w-full"
                          render={<Link href={`/lapangan?court=${lap.id}`} />}
                        >
                          Pilih Jam Main
                          <ArrowRight className="group-hover/button:translate-x-1" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </MotionStaggerItem>
              );
            })}
          </MotionStaggerGrid>
        )}
      </section>

      {/* 3. PERBANDINGAN REGULER (BIRU) VS MEMBER VIP (GOLD/AMBER) — Split Asimetris 7/5 */}
      <section className="bg-white py-[clamp(3.5rem,7vw,5.5rem)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <MotionReveal className="mx-auto max-w-[72ch] text-center">
            <Badge className="mb-2 bg-[#e7f0ff] text-[#094ea8]">
              Pilih Cara Bermain
            </Badge>
            <h2 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Booking Reguler vs Member VIP
            </h2>
            <p className="mt-2 text-sm leading-[1.6] text-slate-500">
              Main santai sesekali dengan Reguler atau amankan jadwal rutin
              mingguan lebih hemat sebagai Member VIP.
            </p>
          </MotionReveal>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Kartu Member VIP (Gold / Amber Theme — Featured 7 kolom) */}
            <MotionReveal delay={0.06} className="lg:col-span-7">
              <div className="sf-card-interactive relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-yellow-50/70 to-white p-7 shadow-lg shadow-amber-500/10">
                <div className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-[#facc15]/25 blur-2xl" />
                <div className="relative">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#facc15] to-[#d97706] text-slate-950 shadow-md shadow-amber-500/25">
                      <Crown className="h-5 w-5" />
                    </span>
                    <Badge className="bg-gradient-to-r from-[#facc15] to-[#f59e0b] font-bold text-slate-950">
                      Hemat Hingga 40%
                    </Badge>
                  </div>
                  <h3 className="mt-5 font-heading text-xl font-extrabold text-slate-900 sm:text-2xl">
                    Membership VIP
                  </h3>
                  <p className="mt-1 max-w-[72ch] text-sm leading-[1.6] text-slate-600">
                    Khusus pemain rutin dengan tarif spesial, periode pilihan
                    1–3 bulan, dan waktu kunci slot lebih lama.
                  </p>
                  <ul className="mt-6 grid grid-cols-1 gap-3 text-sm text-slate-700 sm:grid-cols-2">
                    {[
                      'Paket 1 bulan (4 sesi), 2 bulan (8 sesi), 3 bulan (12 sesi)',
                      'Boleh pilih tanggal lintas bulan (maks 1 sesi/minggu)',
                      'Timer kunci slot member lebih lama: 10 menit',
                      'Kuota ubah jadwal hingga 3x selama masa aktif paket',
                    ].map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 rounded-2xl bg-white/75 p-3 ring-1 ring-amber-200/70"
                      >
                        <Crown className="mt-0.5 h-4 w-4 shrink-0 text-[#d97706]" />
                        <span className="text-xs leading-[1.55] font-medium">
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  size="lg"
                  variant="vip"
                  className="relative mt-7 w-full"
                  render={<Link href="/member" />}
                >
                  <Crown />
                  Daftar Member VIP
                  <ArrowRight className="group-hover/button:translate-x-1" />
                </Button>
              </div>
            </MotionReveal>

            {/* Kartu Reguler (5 kolom) */}
            <MotionReveal delay={0.14} className="lg:col-span-5">
              <div className="sf-card-interactive flex h-full flex-col justify-between rounded-3xl border border-slate-200 bg-[#f8fbff] p-7">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0b63d6] text-white shadow-md shadow-blue-600/20">
                      <CalendarCheck className="h-5 w-5" />
                    </span>
                    <Badge className="bg-[#e7f0ff] text-[#094ea8]">
                      Fleksibel H+7
                    </Badge>
                  </div>
                  <h3 className="mt-5 font-heading text-xl font-extrabold text-slate-900">
                    Booking Reguler
                  </h3>
                  <p className="mt-1 max-w-[72ch] text-sm leading-[1.6] text-slate-500">
                    Cocok untuk permainan insidental bersama teman atau komunitas.
                  </p>
                  <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                    {[
                      'Booking hingga 7 hari ke depan (H+7)',
                      'Klik jam langsung dikunci 7 menit di server',
                      'Bisa bayar DP 50% terlebih dahulu atau langsung Lunas',
                      'Pembatalan per sesi & ubah jadwal 1x (maks H-5 jam)',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0b63d6]" />
                        <span className="leading-[1.55]">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  size="lg"
                  className="mt-7 w-full"
                  render={<Link href="/lapangan" />}
                >
                  Booking Reguler Sekarang
                  <ArrowRight className="group-hover/button:translate-x-1" />
                </Button>
              </div>
            </MotionReveal>
          </div>
        </div>
      </section>

      {/* 4. FASILITAS (Bento Zig-Zag 7/5 — Tanpa Grid Kolom Sama Rata) */}
      <section className="mx-auto max-w-7xl px-4 py-[clamp(3.5rem,7vw,5.5rem)] sm:px-6 lg:px-8">
        <MotionReveal className="max-w-[72ch]">
          <Badge className="mb-2 bg-[#e7f0ff] text-[#094ea8]">
            Kenyamanan Ekstra
          </Badge>
          <h2 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Fasilitas Lengkap di Arena
          </h2>
          <p className="mt-1.5 text-sm leading-[1.6] text-slate-500">
            Dirancang untuk menunjang performa bermain dan pemulihan Anda
            sebelum maupun sesudah pertandingan.
          </p>
        </MotionReveal>

        <MotionStaggerGrid
          stagger={0.12}
          className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-12"
        >
          {fasilitas.map((f, idx) => {
            const Icon = resolveFacilityIcon(f.icon);
            const spanClass = getFacilityGridSpan(idx, fasilitas.length);
            const isWide = spanClass.includes('col-span-7') || spanClass.includes('col-span-12');

            return (
              <MotionStaggerItem key={f.id} className={spanClass}>
                <div
                  className={cn(
                    'sf-card-interactive flex h-full rounded-2xl border border-slate-200/80 bg-white p-6',
                    isWide
                      ? 'flex-col gap-4 sm:flex-row sm:items-center sm:gap-5'
                      : 'flex-col'
                  )}
                >
                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#e7f0ff] text-[#0b63d6]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-heading text-base font-bold text-slate-900">
                      {f.nama}
                    </h3>
                    <p className="mt-1 max-w-[72ch] text-xs leading-[1.6] text-slate-500 sm:text-sm">
                      {f.deskripsi}
                    </p>
                  </div>
                </div>
              </MotionStaggerItem>
            );
          })}
        </MotionStaggerGrid>
      </section>

      {/* 5. TESTIMONI & FAQ (Split Asimetris 5/7) */}
      <section className="bg-white py-[clamp(3.5rem,7vw,5.5rem)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Testimoni */}
            <div className="lg:col-span-5">
              <MotionReveal>
                <Badge className="mb-2 bg-amber-100 text-[#b45309]">
                  Kata Pemain
                </Badge>
                <h2 className="font-heading text-2xl font-extrabold text-slate-900">
                  Testimoni Terbaru
                </h2>
              </MotionReveal>

              <div className="mt-6 space-y-4">
                {testimoni.map((t, idx) => (
                  <MotionReveal key={t.id} delay={idx * 0.12}>
                    <div className="sf-card-interactive rounded-2xl border border-slate-200/80 bg-[#f8fbff] p-5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-heading text-sm font-bold text-slate-900">
                            {t.nama}
                          </p>
                          <p className="text-[11px] font-medium text-slate-500">
                            {t.peran}
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5 text-[#facc15]">
                          {Array.from({ length: t.rating }).map((_, i) => (
                            <Star key={i} className="h-3.5 w-3.5 fill-current" />
                          ))}
                        </div>
                      </div>
                      <p className="mt-3 max-w-[72ch] text-xs leading-[1.6] text-slate-600">
                        &ldquo;{t.pesan}&rdquo;
                      </p>
                    </div>
                  </MotionReveal>
                ))}
                <Button variant="outline" size="sm" render={<Link href="/kontak" />}>
                  Tulis Saran / Testimoni
                  <ArrowRight />
                </Button>
              </div>
            </div>

            {/* FAQ */}
            <div className="lg:col-span-7">
              <MotionReveal>
                <Badge className="mb-2 bg-[#e7f0ff] text-[#094ea8]">
                  Pertanyaan Umum
                </Badge>
                <h2 className="font-heading text-2xl font-extrabold text-slate-900">
                  Sering Ditanyakan (FAQ)
                </h2>
              </MotionReveal>

              <div className="mt-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <Accordion className="divide-y divide-slate-100">
                  {faqs.map((faq) => (
                    <AccordionItem
                      key={faq.id}
                      value={`faq-${faq.id}`}
                      className="py-1"
                    >
                      <AccordionTrigger className="cursor-pointer py-3 font-heading text-sm font-bold text-slate-900 hover:text-[#0b63d6] hover:no-underline">
                        {faq.pertanyaan}
                      </AccordionTrigger>
                      <AccordionContent className="max-w-[72ch] text-xs leading-[1.6] text-slate-600 sm:text-sm">
                        {faq.jawaban}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-[#e7f0ff]/60 px-4 py-3 text-xs text-[#094ea8]">
                <Clock className="h-4 w-4 shrink-0" />
                <span>
                  Butuh bantuan cepat? Kunjungi halaman{' '}
                  <Link href="/kontak" className="font-bold underline">
                    Kontak &amp; Saran
                  </Link>
                  .
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
