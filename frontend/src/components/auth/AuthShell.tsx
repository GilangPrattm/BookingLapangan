import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, CheckCircle2, Crown, Lock, Zap } from 'lucide-react';
import { SportFieldLogo } from '@/components/brand/SportFieldLogo';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  badgeText?: string;
}

export function AuthShell({
  title,
  subtitle,
  children,
  badgeText = 'SportField Arena',
}: AuthShellProps) {
  return (
    <div className="relative flex min-h-screen bg-[#f6f8fb]">
      {/* Panel Visual Kiri (Desktop) */}
      <aside className="relative hidden w-[44%] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0b63d6] via-[#0953b8] to-[#073b87] p-10 text-white lg:flex">
        <div className="sf-court-grid pointer-events-none absolute inset-0 opacity-75" />
        <div className="sf-animate-float pointer-events-none absolute -top-20 -right-20 h-72 w-72 rounded-full bg-[#facc15]/20 blur-3xl" />
        <div className="sf-animate-float-reverse pointer-events-none absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-sky-300/20 blur-3xl" />

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/">
            <SportFieldLogo variant="light" size="md" showTagline />
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-[#facc15] ring-1 ring-white/20 backdrop-blur-sm">
            <Zap className="h-3.5 w-3.5" />
            {badgeText}
          </span>
        </div>

        <div className="relative z-10 my-auto space-y-6">
          <div className="sf-animate-fade-up inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-blue-100 ring-1 ring-white/15">
            <span className="sf-pulse-dot h-2 w-2 rounded-full bg-[#facc15]" />
            Ketersediaan Lapangan Real-Time
          </div>

          <h2 className="sf-animate-fade-up sf-delay-1 font-heading text-3xl leading-tight font-extrabold tracking-tight xl:text-4xl">
            Main Badminton Lebih Mudah,{' '}
            <span className="text-[#facc15]">Jadwal Aman Terkunci.</span>
          </h2>

          <p className="sf-animate-fade-up sf-delay-2 max-w-md text-sm leading-relaxed text-blue-100/90">
            Begitu Anda memilih jam bermain, sistem langsung mengunci slot Anda
            sehingga tidak bisa diambil pemain lain saat Anda menyelesaikan
            pembayaran.
          </p>

          <div className="sf-animate-fade-up sf-delay-3 space-y-3 pt-2">
            {[
              {
                icon: Lock,
                text: 'Kunci slot otomatis 7 menit (Reguler) & 10 menit (Member)',
              },
              {
                icon: CheckCircle2,
                text: 'DP ringan 50% atau langsung Lunas dengan tiket QR Check-In',
              },
              {
                icon: Crown,
                text: 'Paket Member VIP dengan tarif hemat & jadwal prioritas',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.text}
                  className="flex items-center gap-3 rounded-2xl bg-white/10 p-3 text-xs font-medium text-blue-50 ring-1 ring-white/15 backdrop-blur-xs transition-transform duration-300 hover:translate-x-1"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 text-[#facc15]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>{item.text}</span>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative z-10 text-xs text-blue-100/70">
          &copy; 2026 SportField Badminton Arena
        </p>
      </aside>

      {/* Panel Form Kanan */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-8">
        <div className="mb-6 flex w-full max-w-md items-center justify-between lg:justify-end">
          <Link href="/" className="lg:hidden">
            <SportFieldLogo size="sm" />
          </Link>
          <Link
            href="/"
            className="group inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-2xs transition-all hover:border-[#0b63d6]/40 hover:text-[#0b63d6] active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            Kembali ke Beranda
          </Link>
        </div>

        <div className="sf-animate-fade-up w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-blue-950/5 sm:p-8">
          <div className="mb-6">
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
