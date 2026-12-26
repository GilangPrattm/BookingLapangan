import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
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
    <div className="relative flex min-h-[100dvh] bg-[#f6f8fb] lg:h-[100dvh] lg:min-h-0 lg:overflow-hidden">
      {/* Panel Visual Kiri (Desktop) - Minimalis & Rapi */}
      <aside className="relative hidden w-[40%] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0b63d6] via-[#0953b8] to-[#073b87] p-10 text-white lg:flex">
        <div className="sf-court-grid pointer-events-none absolute inset-0 opacity-65" />
        <div className="sf-animate-float pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-[#facc15]/20 blur-3xl" />
        <div className="sf-animate-float-reverse pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-sky-300/20 blur-3xl" />

        <div className="relative z-10">
          <Link href="/" className="inline-block transition-transform duration-200 hover:scale-[1.02] active:scale-95">
            <SportFieldLogo variant="light" size="md" showTagline />
          </Link>
        </div>

        <div className="relative z-10 my-auto max-w-sm space-y-5">
          <div className="sf-animate-fade-up inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-blue-100 ring-1 ring-white/15 backdrop-blur-xs">
            <span className="sf-pulse-dot h-2 w-2 rounded-full bg-[#facc15]" />
            {badgeText}
          </div>

          <h2 className="sf-animate-fade-up sf-delay-1 font-heading text-3xl leading-snug font-extrabold tracking-tight xl:text-4xl">
            Jadwal Aman,{' '}
            <span className="text-[#facc15]">Main Lebih Nyaman.</span>
          </h2>

          <p className="sf-animate-fade-up sf-delay-2 text-sm leading-relaxed text-blue-100/85">
            Pesan lapangan reguler atau kelola paket Member VIP SportField dalam
            hitungan detik tanpa khawatir bentrok jadwal.
          </p>
        </div>

        <p className="relative z-10 text-xs text-blue-100/65">
          &copy; 2026 SportField Badminton Arena
        </p>
      </aside>

      {/* Panel Form Kanan */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-8 lg:min-h-0 lg:overflow-y-auto lg:px-10 lg:py-3 lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden xl:py-4">
        <div className="mb-6 flex w-full max-w-md items-center justify-between lg:mb-2.5 lg:justify-end 2xl:mb-4">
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

        <div className="sf-animate-fade-up w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-blue-950/5 sm:p-8 lg:p-5 2xl:p-7">
          <div className="mb-6 lg:mb-3.5 2xl:mb-5">
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 lg:mt-1">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
