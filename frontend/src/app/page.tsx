'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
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
  CreditCard,
  Crown,
  Droplets,
  HelpCircle,
  QrCode,
  ShieldCheck,
  ShowerHead,
  Sparkles,
  Star,
  Wifi,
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

const BOOKING_STEPS = [
  {
    step: '01',
    icon: CalendarCheck,
    title: 'Pilih Lapangan & Ketuk Jam Main',
    desc: 'Lihat jadwal kosong secara real-time. Begitu Anda mengetuk jam pilihan, slot langsung terkunci di server selama 7 menit (Reguler) atau 10 menit (Member) agar tidak diambil pemain lain.',
  },
  {
    step: '02',
    icon: CreditCard,
    title: 'Tambah Perlengkapan & Bayar DP 50% / Lunas',
    desc: 'Tambahkan shuttlecock atau minuman bila perlu, lalu selesaikan pembayaran ringan mulai DP 50% atau langsung Lunas via QRIS dan Transfer Bank.',
  },
  {
    step: '03',
    icon: QrCode,
    title: 'Datang & Scan Tiket QR di Arena',
    desc: 'Setelah terverifikasi, tiket booking dan QR Code langsung aktif di halaman Riwayat. Cukup tunjukkan ke petugas dan langsung main di lapangan.',
  },
] as const;

const VIP_PACKAGES_PREVIEW = [
  {
    bulan: 1 as const,
    label: '1 Bulan',
    sesi: '4 Sesi Main',
    highlight: 'Cocok untuk coba rutinitas mingguan',
    perks: [
      'Pilih 1 lapangan tetap + jadwal fleksibel (maks 1 sesi/minggu ISO)',
      'Tarif Member VIP jauh lebih hemat dibanding tarif Reguler',
      'Kunci slot lebih lama: 10 menit saat memilih jadwal',
      'Kuota ubah jadwal hingga 3x selama masa aktif paket',
    ],
  },
  {
    bulan: 2 as const,
    label: '2 Bulan',
    sesi: '8 Sesi Main',
    highlight: 'Favorit komunitas sparring rutin',
    perks: [
      'Amankan 8 jadwal latihan rutin lintas bulan sekaligus',
      'Hemat besar di setiap sesi dibanding bayar per jam reguler',
      'Kunci slot prioritas 10 menit tanpa khawatir diserobot',
      'Kuota reschedule hingga 3x dalam masa aktif 2 bulan',
    ],
  },
  {
    bulan: 3 as const,
    label: '3 Bulan',
    sesi: '12 Sesi Main',
    highlight: 'Nilai terbaik untuk klub & pemain tetap',
    perks: [
      'Jadwal aman selama 12 minggu penuh untuk tim atau klub',
      'Tarif spesial Member VIP paling ekonomis di semua tipe court',
      'Prioritas penguncian slot 10 menit langsung di server',
      'Bebas ubah jadwal hingga 3x selama periode aktif',
    ],
  },
] as const;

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
  const isOddLast = idx === total - 1 && remainingAfterLead % 2 === 1;
  if (isOddLast) return 'md:col-span-12';
  return rel % 4 === 0 || rel % 4 === 3
    ? 'md:col-span-6 lg:col-span-7'
    : 'md:col-span-6 lg:col-span-5';
}

function getFacilityGridSpan(idx: number, total: number): string {
  const isOddLast = idx === total - 1 && total % 2 === 1;
  if (isOddLast) return 'md:col-span-12';
  return idx % 4 === 0 || idx % 4 === 3 ? 'md:col-span-7' : 'md:col-span-5';
}

function formatOperasionalDisplay(raw: string | undefined): string {
  if (!raw) return '07:00 – 23:00';
  if (raw === '07-23') return '07:00 – 23:00';
  return raw;
}

export default function HomePage() {
  const [courtFilter, setCourtFilter] = useState<'semua' | 'vip' | 'standar'>(
    'semua'
  );
  const [priceView, setPriceView] = useState<'reguler' | 'member'>('reguler');
  const [vipMonths, setVipMonths] = useState<1 | 2 | 3>(1);

  const { data, isLoading } = useQuery({
    queryKey: ['public', 'home'],
    queryFn: async () => {
      const res = await api.get<PublicHomeData>('/public/home');
      return res.data;
    },
    staleTime: 60_000,
  });

  const webConfig = data?.web_config;
  const lapangans = useMemo(() => data?.lapangans ?? [], [data?.lapangans]);
  const fasilitas = data?.fasilitas ?? [];
  const testimoni = data?.testimoni ?? [];
  const faqs = data?.faqs ?? [];

  const hasVipAndNonVip = useMemo(() => {
    const vipCount = lapangans.filter((l) =>
      l.tipe.toLowerCase().includes('vip')
    ).length;
    return vipCount > 0 && vipCount < lapangans.length;
  }, [lapangans]);

  const filteredLapangans = useMemo(() => {
    if (courtFilter === 'vip') {
      return lapangans.filter((l) => l.tipe.toLowerCase().includes('vip'));
    }
    if (courtFilter === 'standar') {
      return lapangans.filter((l) => !l.tipe.toLowerCase().includes('vip'));
    }
    return lapangans;
  }, [courtFilter, lapangans]);

  const selectedVipPreview =
    VIP_PACKAGES_PREVIEW.find((p) => p.bulan === vipMonths) ??
    VIP_PACKAGES_PREVIEW[0];

  return (
    <PublicShell>
      {/* 1. HERO SECTION: Copy Ringkas + Foto Arena Lapangan */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#062859] via-[#094ea8] to-[#0b63d6] py-[clamp(3rem,6vw,5rem)] text-white">
        <div className="sf-court-grid pointer-events-none absolute inset-0 opacity-60" />
        <div className="sf-animate-float pointer-events-none absolute -top-24 -right-20 h-80 w-80 rounded-full bg-[#facc15]/20 blur-3xl" />
        <div className="sf-animate-float-reverse pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-sky-300/15 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
          {/* Kiri: Value Hook & Quick CTAs */}
          <div className="space-y-5 lg:col-span-6">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={SPRING_TRANSITION}
              className="inline-flex items-center gap-2 rounded-full bg-white/12 px-4 py-1.5 text-xs font-semibold text-[#facc15] ring-1 ring-white/25 backdrop-blur-xs"
            >
              <span className="sf-pulse-dot h-2 w-2 rounded-full bg-[#facc15]" />
              Booking Lapangan Badminton Online · Real-Time
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING_TRANSITION, delay: 0.08 }}
              className="font-heading text-[clamp(2.15rem,4.3vw,3.45rem)] leading-[1.12] font-extrabold tracking-tight"
            >
              Main Badminton Tanpa Antre,{' '}
              <span className="text-[#facc15]">Kunci Jammu Sekarang.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING_TRANSITION, delay: 0.16 }}
              className="max-w-[58ch] text-sm leading-[1.6] text-blue-100/90 sm:text-base"
            >
              Lihat jadwal kosong secara real-time, pilih jam bermain favorit
              Anda, dan amankan lapangan dengan DP ringan 50% atau Lunas.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING_TRANSITION, delay: 0.24 }}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <Button size="lg" variant="vip" render={<Link href="/lapangan" />}>
                <CalendarCheck />
                Pesan Lapangan
                <ArrowRight className="group-hover/button:translate-x-1" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-white/35 bg-white/10 text-white backdrop-blur-xs hover:bg-white hover:text-[#094ea8]"
                render={<Link href="/member" />}
              >
                <Crown className="text-[#facc15]" />
                Paket Member VIP
              </Button>
            </motion.div>

            {/* Ringkasan Arena Compact */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...SPRING_TRANSITION, delay: 0.32 }}
              className="grid grid-cols-3 gap-3 border-t border-white/15 pt-5"
            >
              <div>
                <p className="font-heading text-lg font-extrabold text-white sm:text-xl">
                  {webConfig ? `${webConfig.total_lapangan} Court` : '4 Court'}
                </p>
                <p className="text-[11px] font-medium text-blue-100/80">
                  Karpet Standar BWF
                </p>
              </div>
              <div>
                <p className="font-heading text-lg font-extrabold text-[#facc15] sm:text-xl">
                  {formatOperasionalDisplay(webConfig?.jam_operasional)}
                </p>
                <p className="text-[11px] font-medium text-blue-100/80">
                  Buka Setiap Hari
                </p>
              </div>
              <div>
                <p className="font-heading text-lg font-extrabold text-white sm:text-xl">
                  DP {webConfig?.min_dp_persen ?? 50}%
                </p>
                <p className="text-[11px] font-medium text-blue-100/80">
                  Hold Slot Anti-Bentrok
                </p>
              </div>
            </motion.div>
          </div>

          {/* Kanan: Foto Arena Lapangan Badminton */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING_TRANSITION, delay: 0.16 }}
            className="lg:col-span-6"
          >
            <div className="group relative aspect-[16/10] w-full overflow-hidden rounded-3xl border border-white/25 bg-[#07377d] shadow-2xl shadow-slate-950/35 ring-1 ring-white/15">
              <Image
                src="/images/arena-hero.jpg"
                alt="SportField Indoor Badminton Arena"
                fill
                priority
                className="object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/25 via-transparent to-transparent" />
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. CARA BOOKING DALAM 3 LANGKAH (Hilangkan Kebingungan Pengunjung Baru) */}
      <section className="border-b border-slate-200/80 bg-white py-[clamp(3.25rem,6vw,4.75rem)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <MotionReveal className="lg:sticky lg:top-24 lg:col-span-4">
              <Badge className="mb-2.5 bg-[#e7f0ff] text-[#094ea8]">
                Panduan Cepat
              </Badge>
              <h2 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Baru Pertama Kali? Begini Cara Bookingnya.
              </h2>
              <p className="mt-2.5 max-w-[72ch] text-sm leading-[1.6] text-slate-500">
                Seluruh proses booking dilakukan online dari HP Anda dalam 3
                langkah singkat—tanpa perlu tanya admin manual via chat.
              </p>
              <Button
                size="default"
                className="mt-5"
                render={<Link href="/lapangan" />}
              >
                Coba Pilih Jam Sekarang
                <ArrowRight className="group-hover/button:translate-x-1" />
              </Button>
            </MotionReveal>

            <MotionStaggerGrid
              stagger={0.12}
              className="space-y-4 lg:col-span-8"
            >
              {BOOKING_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <MotionStaggerItem key={item.step}>
                    <div className="sf-card-interactive flex flex-col gap-4 rounded-2xl border border-slate-200/85 bg-[#f8fbff] p-5 sm:flex-row sm:items-center sm:gap-5 sm:p-6">
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="font-mono text-sm font-extrabold text-[#0b63d6]">
                          {item.step}
                        </span>
                        <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0b63d6] text-white shadow-md shadow-blue-600/20">
                          <Icon className="h-5 w-5" />
                        </span>
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-heading text-base font-bold text-slate-900 sm:text-lg">
                          {item.title}
                        </h3>
                        <p className="mt-1 max-w-[72ch] text-xs leading-[1.6] text-slate-600 sm:text-sm">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  </MotionStaggerItem>
                );
              })}
            </MotionStaggerGrid>
          </div>
        </div>
      </section>

      {/* 3. SHOWCASE LAPANGAN AKTIF (Foto Nyata + Filter Tipe + Toggle Harga) */}
      <section className="mx-auto max-w-7xl px-4 py-[clamp(3.5rem,6.5vw,5.25rem)] sm:px-6 lg:px-8">
        <MotionReveal className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <Badge className="mb-2 bg-[#e7f0ff] text-[#094ea8]">
              Arena Kami
            </Badge>
            <h2 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Kenali Tipe Lapangan &amp; Tarifnya
            </h2>
            <p className="mt-1.5 max-w-[72ch] text-sm leading-[1.6] text-slate-500">
              Pilih lapangan Standar yang cerah atau Lapangan VIP dengan pencahayaan
              eksklusif. Gunakan tombol bandingkan harga di sebelah kanan.
            </p>
          </div>

          {/* Interactive Controls: Filter Tipe + Switcher Tarif */}
          <div className="flex flex-wrap items-center gap-2.5">
            {hasVipAndNonVip && (
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
                {(
                  [
                    { key: 'semua', label: 'Semua' },
                    { key: 'vip', label: 'VIP' },
                    { key: 'standar', label: 'Standar' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setCourtFilter(tab.key)}
                    className={cn(
                      'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-all',
                      courtFilter === tab.key
                        ? 'bg-[#0b63d6] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setPriceView('reguler')}
                className={cn(
                  'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-all',
                  priceView === 'reguler'
                    ? 'bg-[#0b63d6] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                Tarif Reguler
              </button>
              <button
                type="button"
                onClick={() => setPriceView('member')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-all',
                  priceView === 'member'
                    ? 'bg-gradient-to-r from-[#facc15] to-[#f59e0b] text-slate-950 shadow-2xs'
                    : 'text-amber-700 hover:bg-amber-50'
                )}
              >
                <Crown className="h-3.5 w-3.5" />
                Tarif Member
              </button>
            </div>
          </div>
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
            {filteredLapangans.map((lap, idx) => {
              const isVipCourt = lap.tipe.toLowerCase().includes('vip');
              const isFeatured = idx === 0 && filteredLapangans.length > 1;
              const colSpan = getCourtGridSpan(idx, filteredLapangans.length);
              const imageSrc =
                lap.foto ||
                (isVipCourt
                  ? '/images/court-vip.jpg'
                  : '/images/court-reguler.jpg');
              const savings = Math.max(
                0,
                lap.harga_per_jam - lap.harga_per_jam_member
              );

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
                        'relative overflow-hidden bg-slate-900',
                        isFeatured
                          ? 'h-56 sm:col-span-5 sm:h-full sm:min-h-72'
                          : 'h-52'
                      )}
                    >
                      <Image
                        src={imageSrc}
                        alt={lap.nama_lapangan}
                        fill
                        className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-slate-950/20" />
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
                      {savings > 0 && priceView === 'member' && (
                        <Badge className="absolute bottom-3 left-3 bg-emerald-500 font-bold text-white shadow-sm">
                          Hemat {formatRupiah(savings)}/jam
                        </Badge>
                      )}
                    </div>

                    <div
                      className={cn(
                        'flex flex-1 flex-col p-6',
                        isFeatured && 'sm:col-span-7 sm:justify-between'
                      )}
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-heading text-lg font-bold text-slate-900 sm:text-xl">
                            {lap.nama_lapangan}
                          </h3>
                          {isFeatured && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#e7f0ff] px-2.5 py-0.5 text-[11px] font-bold text-[#094ea8]">
                              <Sparkles className="h-3 w-3" />
                              Favorit Pemain
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 line-clamp-2 max-w-[72ch] text-xs leading-[1.6] text-slate-500 sm:text-sm">
                          {lap.deskripsi ||
                            'Lapangan badminton indoor nyaman dengan pencahayaan merata dan permukaan lantai anti-slip.'}
                        </p>
                      </div>

                      <div className="mt-5">
                        <div
                          className={cn(
                            'rounded-2xl border p-3.5 transition-colors',
                            priceView === 'member'
                              ? 'border-amber-200 bg-amber-50/75'
                              : 'border-slate-100 bg-slate-50'
                          )}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="flex items-center gap-1 text-xs font-semibold text-slate-600">
                              {priceView === 'member' ? (
                                <>
                                  <Crown className="h-3.5 w-3.5 text-[#d97706]" />
                                  Harga Member VIP
                                </>
                              ) : (
                                'Harga Booking Reguler'
                              )}
                            </span>
                            <span
                              className={cn(
                                'font-mono text-base font-extrabold',
                                priceView === 'member'
                                  ? 'text-[#b45309]'
                                  : 'text-[#0b63d6]'
                              )}
                            >
                              {formatRupiah(
                                priceView === 'member'
                                  ? lap.harga_per_jam_member
                                  : lap.harga_per_jam
                              )}
                              <span className="text-xs font-semibold">/jam</span>
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500">
                            {priceView === 'member'
                              ? `Tarif normal reguler ${formatRupiah(lap.harga_per_jam)}/jam`
                              : `Atau ${formatRupiah(lap.harga_per_jam_member)}/jam khusus Member VIP`}
                          </p>
                        </div>

                        <Button
                          className="mt-4 w-full"
                          variant={priceView === 'member' ? 'vip' : 'default'}
                          render={
                            <Link
                              href={
                                priceView === 'member'
                                  ? '/member'
                                  : `/lapangan?court=${lap.id}`
                              }
                            />
                          }
                        >
                          {priceView === 'member'
                            ? 'Pilih untuk Paket Member'
                            : 'Cek Jam Kosong'}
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

      {/* 4. SECTION KONTRAS BIRU TUA + GOLD: REGULER VS MEMBER VIP INTERAKTIF */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#062859] via-[#094ea8] to-[#0b63d6] py-[clamp(3.75rem,7vw,5.75rem)] text-white">
        <div className="sf-court-grid pointer-events-none absolute inset-0 opacity-45" />
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#facc15]/20 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <MotionReveal className="max-w-[72ch]">
            <Badge className="mb-2.5 bg-[#facc15] font-bold text-slate-950">
              Reguler vs Membership VIP
            </Badge>
            <h2 className="font-heading text-2xl font-extrabold text-white sm:text-3xl">
              Main Sekali-Sekali atau Rutin Tiap Minggu?
            </h2>
            <p className="mt-2 text-sm leading-[1.6] text-blue-100/90">
              Pilih skema yang paling sesuai dengan gaya bermain tim Anda. Klik
              durasi paket Member VIP di bawah untuk melihat keuntungannya.
            </p>
          </MotionReveal>

          <div className="mt-9 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Kartu Member VIP Interaktif (Gold Accent — 7 kolom) */}
            <MotionReveal delay={0.06} className="lg:col-span-7">
              <div className="flex h-full flex-col justify-between rounded-3xl border border-[#facc15]/45 bg-gradient-to-br from-slate-950/60 via-[#082f68]/80 to-[#094ea8]/70 p-6 shadow-2xl backdrop-blur-md sm:p-7">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#facc15] to-[#d97706] text-slate-950 shadow-lg shadow-amber-500/25">
                        <Crown className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="font-heading text-xl font-extrabold text-white">
                          Membership VIP
                        </h3>
                        <p className="text-xs text-[#fde68a]">
                          {selectedVipPreview.highlight}
                        </p>
                      </div>
                    </div>
                    <Badge className="bg-[#facc15] font-extrabold text-slate-950">
                      {selectedVipPreview.sesi}
                    </Badge>
                  </div>

                  {/* Duration Switcher Pills */}
                  <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-white/10 p-1.5 ring-1 ring-white/15">
                    {VIP_PACKAGES_PREVIEW.map((pkg) => {
                      const active = vipMonths === pkg.bulan;
                      return (
                        <button
                          key={pkg.bulan}
                          type="button"
                          onClick={() => setVipMonths(pkg.bulan)}
                          className={cn(
                            'cursor-pointer rounded-xl px-2 py-2 text-center transition-all duration-200',
                            active
                              ? 'bg-[#facc15] text-slate-950 shadow-md'
                              : 'text-blue-100 hover:bg-white/10'
                          )}
                        >
                          <p className="font-heading text-xs font-extrabold sm:text-sm">
                            {pkg.label}
                          </p>
                          <p
                            className={cn(
                              'text-[10px] font-semibold',
                              active ? 'text-slate-800' : 'text-blue-200/80'
                            )}
                          >
                            {pkg.sesi}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <ul className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {selectedVipPreview.perks.map((perk) => (
                      <li
                        key={perk}
                        className="flex items-start gap-2.5 rounded-2xl bg-white/10 p-3 text-xs leading-[1.55] text-blue-50 ring-1 ring-white/10"
                      >
                        <Crown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#facc15]" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  size="lg"
                  variant="vip"
                  className="mt-6 w-full"
                  render={<Link href="/member" />}
                >
                  <Crown />
                  Daftar Member VIP ({selectedVipPreview.label})
                  <ArrowRight className="group-hover/button:translate-x-1" />
                </Button>
              </div>
            </MotionReveal>

            {/* Kartu Booking Reguler Putih Kontras Tinggi (5 kolom) */}
            <MotionReveal delay={0.14} className="lg:col-span-5">
              <div className="flex h-full flex-col justify-between rounded-3xl bg-white p-6 text-slate-900 shadow-2xl sm:p-7">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0b63d6] text-white shadow-md shadow-blue-600/20">
                      <CalendarCheck className="h-5 w-5" />
                    </span>
                    <Badge className="bg-[#e7f0ff] font-bold text-[#094ea8]">
                      Booking Reguler H+7
                    </Badge>
                  </div>

                  <h3 className="mt-5 font-heading text-xl font-extrabold text-slate-900">
                    Booking Reguler Fleksibel
                  </h3>
                  <p className="mt-1.5 max-w-[72ch] text-sm leading-[1.6] text-slate-500">
                    Ideal untuk main santai tanpa ikatan bulanan bersama teman
                    kantor atau komunitas.
                  </p>

                  <ul className="mt-5 space-y-3 text-sm text-slate-700">
                    {[
                      'Pesan slot hingga 7 hari ke depan (H+7)',
                      'Klik jam langsung dikunci 7 menit untuk checkout',
                      'Fleksibel bayar DP 50% dulu atau langsung Lunas',
                      'Bisa batal per sesi & ubah jadwal 1x (maks H-5 jam)',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0b63d6]" />
                        <span className="text-xs leading-[1.55] sm:text-sm">
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  size="lg"
                  className="mt-6 w-full"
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

      {/* 5. FASILITAS ARENA (Bento Zig-Zag 7/5 di Background Putih Bersih) */}
      <section className="bg-white py-[clamp(3.5rem,6.5vw,5.25rem)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <MotionReveal className="max-w-[72ch]">
            <Badge className="mb-2 bg-[#e7f0ff] text-[#094ea8]">
              Kenyamanan Ekstra
            </Badge>
            <h2 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Fasilitas Lengkap di Arena
            </h2>
            <p className="mt-1.5 text-sm leading-[1.6] text-slate-500">
              Dirancang agar Anda nyaman dari parkiran hingga selesai bermain.
            </p>
          </MotionReveal>

          <MotionStaggerGrid
            stagger={0.12}
            className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-12"
          >
            {fasilitas.map((f, idx) => {
              const Icon = resolveFacilityIcon(f.icon);
              const spanClass = getFacilityGridSpan(idx, fasilitas.length);
              const isWide =
                spanClass.includes('col-span-7') ||
                spanClass.includes('col-span-12');

              return (
                <MotionStaggerItem key={f.id} className={spanClass}>
                  <div
                    className={cn(
                      'sf-card-interactive flex h-full rounded-2xl border border-slate-200/80 bg-[#f8fbff] p-6',
                      isWide
                        ? 'flex-col gap-4 sm:flex-row sm:items-center sm:gap-5'
                        : 'flex-col'
                    )}
                  >
                    <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0b63d6] text-white shadow-sm shadow-blue-600/20">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-heading text-base font-bold text-slate-900">
                        {f.nama}
                      </h3>
                      <p className="mt-1 max-w-[72ch] text-xs leading-[1.6] text-slate-600 sm:text-sm">
                        {f.deskripsi}
                      </p>
                    </div>
                  </div>
                </MotionStaggerItem>
              );
            })}
          </MotionStaggerGrid>
        </div>
      </section>

      {/* 6. TESTIMONI, FAQ & PENUTUP CTA */}
      <section className="mx-auto max-w-7xl px-4 py-[clamp(3.5rem,6.5vw,5.25rem)] sm:px-6 lg:px-8">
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
                  <div className="sf-card-interactive rounded-2xl border border-slate-200/80 bg-white p-5">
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

            <div className="mt-4 flex items-center gap-2 rounded-2xl bg-[#e7f0ff]/75 px-4 py-3 text-xs text-[#094ea8]">
              <Clock className="h-4 w-4 shrink-0" />
              <span>
                Masih ada pertanyaan? Kunjungi halaman{' '}
                <Link href="/kontak" className="font-bold underline">
                  Kontak &amp; Saran
                </Link>
                .
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Action Banner */}
        <MotionReveal className="mt-14">
          <div className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-3xl bg-gradient-to-r from-[#094ea8] to-[#0b63d6] p-7 text-white shadow-xl shadow-blue-900/15 sm:flex-row sm:items-center sm:p-10">
            <div className="sf-court-grid pointer-events-none absolute inset-0 opacity-40" />
            <div className="relative max-w-[60ch] space-y-2">
              <h2 className="font-heading text-2xl font-extrabold sm:text-3xl">
                Siap Main Badminton Hari Ini?
              </h2>
              <p className="text-sm leading-[1.6] text-blue-100/90">
                Jangan tunggu slot jam malam habis dipesan tim lain. Cek jadwal
                sekarang dan langsung kunci lapangan favoritmu.
              </p>
            </div>
            <div className="relative flex shrink-0 flex-wrap items-center gap-3">
              <Button size="lg" variant="vip" render={<Link href="/lapangan" />}>
                <CalendarCheck />
                Pesan Lapangan
                <ArrowRight className="group-hover/button:translate-x-1" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-white/35 bg-white/10 text-white hover:bg-white hover:text-[#094ea8]"
                render={<Link href="/kontak" />}
              >
                <HelpCircle />
                Hubungi Kami
              </Button>
            </div>
          </div>
        </MotionReveal>
      </section>
    </PublicShell>
  );
}
