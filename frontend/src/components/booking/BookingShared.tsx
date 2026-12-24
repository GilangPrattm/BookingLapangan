'use client';

import { motion } from 'framer-motion';
import { cn } from 'cn';
import {
  Check,
  Clock,
  Copy,
  Loader2,
  Lock,
  QrCode,
  Building2,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { formatCountdown, formatRupiah } from '@/lib/format';
import type { CourtSlot } from '@/types/api';

interface SlotCardProps {
  slot: CourtSlot;
  variant?: 'reguler' | 'member';
  isBusy?: boolean;
  onClick?: () => void;
}

export function SlotCard({
  slot,
  variant = 'reguler',
  isBusy = false,
  onClick,
}: SlotCardProps) {
  const isAvailable = slot.status === 'tersedia';
  const isMine = slot.status === 'hold_saya';
  const isOtherHold = slot.status === 'hold_orang_lain';
  const isBooked = slot.status === 'dibooking';
  const isPast = slot.status === 'lewat';
  const clickable = (isAvailable || isMine) && !isBusy;

  const isMember = variant === 'member';

  return (
    <motion.button
      type="button"
      disabled={!clickable}
      onClick={clickable ? onClick : undefined}
      whileHover={clickable ? { y: -3, scale: 1.02 } : undefined}
      whileTap={clickable ? { scale: 0.95 } : undefined}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      className={cn(
        'group relative flex flex-col items-start justify-between rounded-2xl border p-3.5 text-left transition-colors duration-200 select-none',
        isMine &&
          (isMember
            ? 'border-[#d97706] bg-gradient-to-br from-amber-50 to-yellow-100/80 shadow-md shadow-amber-500/20 ring-2 ring-[#facc15]/60'
            : 'border-[#0b63d6] bg-gradient-to-br from-[#e7f0ff] to-blue-50 shadow-md shadow-blue-600/15 ring-2 ring-[#0b63d6]/30'),
        isAvailable &&
          (isMember
            ? 'cursor-pointer border-slate-200 bg-white hover:border-amber-400 hover:bg-amber-50/40 hover:shadow-md'
            : 'cursor-pointer border-slate-200 bg-white hover:border-[#0b63d6]/60 hover:bg-[#e7f0ff]/35 hover:shadow-md'),
        isOtherHold &&
          'cursor-not-allowed border-amber-200 bg-amber-50/50 text-amber-800/80 opacity-85',
        isBooked &&
          'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400',
        isPast &&
          'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300'
      )}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span
          className={cn(
            'font-mono text-xs font-bold tracking-tight',
            isMine
              ? isMember
                ? 'text-[#b45309]'
                : 'text-[#094ea8]'
              : isAvailable
                ? 'text-slate-900'
                : 'text-slate-400'
          )}
        >
          {slot.jam_display}
        </span>

        {isBusy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0b63d6]" />
        ) : isMine ? (
          <span
            className={cn(
              'sf-animate-pop inline-flex h-5 w-5 items-center justify-center rounded-full text-white shadow-xs',
              isMember ? 'bg-[#d97706]' : 'bg-[#0b63d6]'
            )}
          >
            <Check className="h-3 w-3" />
          </span>
        ) : isOtherHold ? (
          <Lock className="h-3.5 w-3.5 text-amber-600" />
        ) : null}
      </div>

      <div className="mt-2.5 flex w-full items-center justify-between gap-1">
        <span
          className={cn(
            'text-xs font-bold',
            isMine
              ? isMember
                ? 'text-[#b45309]'
                : 'text-[#0b63d6]'
              : isAvailable
                ? 'text-emerald-600'
                : 'text-slate-400 line-through'
          )}
        >
          {formatRupiah(slot.harga)}
        </span>

        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[10px] font-semibold',
            isMine &&
              (isMember
                ? 'bg-[#facc15] text-slate-950'
                : 'bg-[#0b63d6] text-white'),
            isAvailable && 'bg-emerald-50 text-emerald-700',
            isOtherHold && 'bg-amber-100 text-amber-800',
            isBooked && 'bg-slate-200/80 text-slate-500',
            isPast && 'bg-slate-100 text-slate-400'
          )}
        >
          {isMine
            ? 'Dikunci Anda'
            : isAvailable
              ? 'Tersedia'
              : isOtherHold
                ? 'Dikunci Lain'
                : isBooked
                  ? 'Terpesan'
                  : 'Lewat'}
        </span>
      </div>
    </motion.button>
  );
}

export function HoldCountdownBanner({
  remainingSeconds,
  label = 'Kunci Jadwal Aktif',
  variant = 'reguler',
}: {
  remainingSeconds: number;
  label?: string;
  variant?: 'reguler' | 'member';
}) {
  const isCritical = remainingSeconds > 0 && remainingSeconds <= 60;
  const maxSeconds = variant === 'member' ? 600 : 420;
  const percent = Math.min(100, Math.max(0, (remainingSeconds / maxSeconds) * 100));

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'overflow-hidden rounded-2xl border p-4 transition-colors',
        isCritical
          ? 'animate-pulse border-red-300 bg-red-50 text-red-800'
          : variant === 'member'
            ? 'border-amber-300 bg-amber-50/80 text-amber-900'
            : 'border-[#0b63d6]/30 bg-[#e7f0ff]/75 text-[#094ea8]'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold sm:text-sm">
          <Clock className="h-4 w-4 shrink-0" />
          <span>{label} — selesaikan sebelum waktu habis</span>
        </div>
        <span
          className={cn(
            'rounded-xl px-3 py-1 font-mono text-base font-extrabold tracking-wider',
            isCritical
              ? 'bg-red-600 text-white'
              : variant === 'member'
                ? 'bg-[#d97706] text-white'
                : 'bg-[#0b63d6] text-white'
          )}
        >
          {formatCountdown(remainingSeconds)}
        </span>
      </div>
      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
        <motion.div
          className={cn(
            'h-full rounded-full',
            isCritical
              ? 'bg-red-600'
              : variant === 'member'
                ? 'bg-[#d97706]'
                : 'bg-[#0b63d6]'
          )}
          initial={false}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.4 }}
        />
      </div>
    </motion.div>
  );
}

export const PAYMENT_CHANNELS = {
  qris: {
    id: 'qris' as const,
    title: 'QRIS SportField (Dummy)',
    subtitle: 'Scan kode QR menggunakan GoPay, OVO, DANA, atau Mobile Banking',
    account: 'ID: SF-QRIS-88001234',
    owner: 'a.n. SportField Arena (Dummy)',
  },
  bca: {
    id: 'bca' as const,
    title: 'Transfer Bank BCA (Dummy)',
    subtitle: 'Transfer ke rekening virtual / BCA resmi SportField',
    account: '8270 1122 3344',
    owner: 'a.n. PT SportField Arena (Dummy)',
  },
  mandiri: {
    id: 'mandiri' as const,
    title: 'Transfer Bank Mandiri (Dummy)',
    subtitle: 'Transfer ke rekening Bank Mandiri resmi SportField',
    account: '1320 0099 8877 6',
    owner: 'a.n. PT SportField Arena (Dummy)',
  },
};

export function PaymentInstructionCard({
  method,
  onSelect,
}: {
  method: 'qris' | 'bca' | 'mandiri';
  onSelect: (method: 'qris' | 'bca' | 'mandiri') => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text.replace(/\s+/g, ''));
      setCopiedId(id);
      toast.success('Nomor rekening / ID berhasil disalin!');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error('Gagal menyalin teks.');
    }
  };

  const selected = PAYMENT_CHANNELS[method];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {(['qris', 'bca', 'mandiri'] as const).map((key) => {
          const item = PAYMENT_CHANNELS[key];
          const active = method === key;
          return (
            <motion.button
              key={key}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelect(key)}
              className={cn(
                'flex cursor-pointer flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition-all',
                active
                  ? 'border-[#0b63d6] bg-[#e7f0ff]/75 shadow-sm ring-2 ring-[#0b63d6]/25'
                  : 'border-slate-200 bg-white hover:border-[#0b63d6]/40'
              )}
            >
              <span className="flex items-center gap-2 font-heading text-sm font-bold text-slate-900">
                {key === 'qris' ? (
                  <QrCode className="h-4 w-4 text-[#0b63d6]" />
                ) : (
                  <Building2 className="h-4 w-4 text-[#0b63d6]" />
                )}
                {key.toUpperCase()}
              </span>
              <span className="text-[11px] text-slate-500">
                {key === 'qris' ? 'Instan E-Wallet & Bank' : item.owner}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* Panel Instruksi Metode Terpilih */}
      <motion.div
        key={method}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="rounded-2xl border border-[#0b63d6]/20 bg-[#f8fbff] p-4"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p className="font-heading text-sm font-bold text-slate-900">
              {selected.title}
            </p>
            <p className="text-xs text-slate-500">{selected.subtitle}</p>
            <p className="pt-1 font-mono text-base font-extrabold text-[#0b63d6]">
              {selected.account}
            </p>
            <p className="text-xs font-medium text-slate-600">
              {selected.owner}
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleCopy(selected.account, selected.id)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#0b63d6]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#0b63d6] shadow-2xs transition hover:bg-[#e7f0ff] active:scale-95"
          >
            {copiedId === selected.id ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Salin Nomor
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
