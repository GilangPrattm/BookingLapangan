'use client';

import type { ReactNode } from 'react';
import { cn } from 'cn';
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { ApiMeta } from '@/types/api';

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="sf-animate-fade-up flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function AdminStatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  const cls =
    s === 'aktif' ||
    s === 'disetujui' ||
    s === 'valid' ||
    s === 'lunas' ||
    s === 'approved' ||
    s === 'tersedia'
      ? 'bg-emerald-100 text-emerald-800'
      : s === 'pending' ||
          s === 'menunggu' ||
          s === 'menunggu_verifikasi' ||
          s === 'belum_lunas' ||
          s === 'dp_bayar' ||
          s === 'hold'
        ? 'bg-amber-100 text-amber-800'
        : s === 'selesai'
          ? 'bg-[#e7f0ff] text-[#094ea8]'
          : s === 'nonaktif'
            ? 'bg-slate-200 text-slate-700'
            : 'bg-red-100 text-red-700';

  return (
    <Badge className={cn('text-[10px] font-bold uppercase', cls)}>
      {status.replaceAll('_', ' ')}
    </Badge>
  );
}

export function AdminPagination({
  meta,
  page,
  onPageChange,
}: {
  meta?: ApiMeta;
  page: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (!meta || meta.last_page <= 1) {
    return null;
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-xs text-slate-600">
      <span>
        Halaman <strong>{meta.current_page}</strong> dari{' '}
        <strong>{meta.last_page}</strong> ({meta.total} total data)
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="xs"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft />
          Prev
        </Button>
        <Button
          variant="outline"
          size="xs"
          disabled={page >= meta.last_page}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

export function ConfirmDeleteButton({
  title = 'Hapus Data Ini?',
  description = 'Tindakan ini permanen dan tidak dapat dibatalkan.',
  disabled = false,
  onConfirm,
  label,
}: {
  title?: string;
  description?: string;
  disabled?: boolean;
  onConfirm: () => void | Promise<void>;
  label?: string;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={
          <Button
            variant="destructive"
            size={label ? 'xs' : 'icon-xs'}
            disabled={disabled}
            aria-label={title}
          />
        }
      >
        <Trash2 />
        {label && <span>{label}</span>}
      </AlertDialogTrigger>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Batal</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Ya, Hapus</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
