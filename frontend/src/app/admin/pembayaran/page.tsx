'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Eye, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminPagination,
  AdminStatusBadge,
} from '@/components/admin/AdminShared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ApiError, api } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import type { AdminPembayaranItem } from '@/types/admin';

export default function AdminPembayaranPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [previewItem, setPreviewItem] = useState<AdminPembayaranItem | null>(
    null
  );
  const [rejectTarget, setRejectTarget] = useState<AdminPembayaranItem | null>(
    null
  );
  const [alasanTolak, setAlasanTolak] = useState('');
  const [processing, setProcessing] = useState(false);

  const { data: res, isLoading } = useQuery({
    queryKey: ['admin', 'pembayaran', page, statusFilter],
    queryFn: async () => {
      const p = new URLSearchParams({ page: String(page), per_page: '15' });
      if (statusFilter) p.set('status', statusFilter);
      return api.get<AdminPembayaranItem[]>(`/admin/pembayaran?${p.toString()}`);
    },
  });

  const handleValidate = async (
    item: AdminPembayaranItem,
    aksi: 'valid' | 'tolak',
    alasan?: string
  ) => {
    setProcessing(true);
    try {
      await api.post(`/admin/pembayaran/${item.id}/validate`, {
        aksi,
        alasan_penolakan: alasan,
      });
      toast.success(
        aksi === 'valid'
          ? 'Pembayaran divalidasi & tercatat di Keuangan.'
          : 'Pembayaran ditolak & slot dilepas.'
      );
      setPreviewItem(null);
      setRejectTarget(null);
      setAlasanTolak('');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'pembayaran'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'keuangan'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal memproses pembayaran.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const summary = res?.meta?.summary as Record<string, number> | undefined;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Validasi Pembayaran"
        description="Periksa bukti transfer / QRIS dari pelanggan dan konfirmasi masuk ke laporan keuangan."
        actions={
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-input bg-white px-3 text-xs font-semibold"
          >
            <option value="">Semua Status</option>
            <option value="menunggu">Menunggu</option>
            <option value="valid">Valid</option>
            <option value="tidak_valid">Tidak Valid</option>
          </select>
        }
      />

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
            <p className="text-xs font-semibold text-amber-800">
              Menunggu Verifikasi
            </p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-[#d97706]">
              {summary.menunggu ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
            <p className="text-xs font-semibold text-emerald-800">Valid</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-emerald-700">
              {summary.valid ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">Tidak Valid</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-red-600">
              {summary.tidak_valid ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">
              Total Pembayaran Valid
            </p>
            <p className="mt-1 font-heading text-xl font-extrabold text-[#0b63d6]">
              {formatRupiah(summary.total_valid_amount ?? 0)}
            </p>
          </div>
        </div>
      )}

      {isLoading ? (
        <Skeleton className="h-72 rounded-3xl" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kode Booking</TableHead>
                  <TableHead>Pelanggan</TableHead>
                  <TableHead>Tipe</TableHead>
                  <TableHead>Metode</TableHead>
                  <TableHead>Nominal</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(res?.data ?? []).map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs font-bold text-[#0b63d6]">
                      <Link
                        href={`/admin/booking/${p.booking_id}`}
                        className="hover:underline"
                      >
                        {p.kode_booking}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {p.nama_user ?? '-'}
                    </TableCell>
                    <TableCell className="text-xs">{p.tipe}</TableCell>
                    <TableCell className="text-xs uppercase">
                      {p.method}
                    </TableCell>
                    <TableCell className="text-xs font-bold">
                      {formatRupiah(p.amount)}
                    </TableCell>
                    <TableCell>
                      <AdminStatusBadge status={p.status_verifikasi} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {p.bukti_url && (
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => setPreviewItem(p)}
                          >
                            <Eye />
                            Bukti
                          </Button>
                        )}
                        {p.status_verifikasi === 'menunggu' && (
                          <>
                            <Button
                              size="xs"
                              disabled={processing}
                              onClick={() => handleValidate(p, 'valid')}
                            >
                              <Check />
                              Valid
                            </Button>
                            <Button
                              variant="destructive"
                              size="xs"
                              disabled={processing}
                              onClick={() => setRejectTarget(p)}
                            >
                              <X />
                              Tolak
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <AdminPagination meta={res?.meta} page={page} onPageChange={setPage} />

      {/* Modal Preview Bukti Pembayaran */}
      <Dialog
        open={Boolean(previewItem)}
        onOpenChange={(open) => {
          if (!open) setPreviewItem(null);
        }}
      >
        <DialogContent className="rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Bukti Pembayaran {previewItem?.kode_booking}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {previewItem?.nama_user} · Nominal:{' '}
              {formatRupiah(previewItem?.amount)} ({previewItem?.tipe})
            </DialogDescription>
          </DialogHeader>

          {previewItem?.bukti_url && (
            <div className="space-y-2 rounded-2xl border bg-slate-50 p-3">
              {previewItem.bukti_url.toLowerCase().endsWith('.pdf') ? (
                <a
                  href={previewItem.bukti_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-bold text-[#0b63d6] underline"
                >
                  Buka Dokumen PDF Bukti Transfer di Tab Baru
                </a>
              ) : (
                <img
                  src={previewItem.bukti_url}
                  alt="Bukti pembayaran"
                  className="max-h-80 w-full rounded-xl object-contain"
                />
              )}
            </div>
          )}

          {previewItem?.status_verifikasi === 'menunggu' && (
            <DialogFooter>
              <Button
                variant="destructive"
                onClick={() => {
                  const target = previewItem;
                  setPreviewItem(null);
                  if (target) setRejectTarget(target);
                }}
              >
                Tolak
              </Button>
              <Button
                loading={processing}
                onClick={() =>
                  previewItem && handleValidate(previewItem, 'valid')
                }
              >
                Setujui (Valid)
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Alasan Tolak Pembayaran */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tolak Pembayaran {rejectTarget?.kode_booking}</DialogTitle>
            <DialogDescription className="text-xs">
              Slot yang terkait dengan booking ini akan otomatis dilepas
              kembali.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Alasan Penolakan</Label>
            <Input
              placeholder="Contoh: Bukti transfer tidak terbaca / nominal kurang"
              value={alasanTolak}
              onChange={(e) => setAlasanTolak(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              loading={processing}
              onClick={() =>
                rejectTarget &&
                handleValidate(
                  rejectTarget,
                  'tolak',
                  alasanTolak.trim() || 'Bukti pembayaran tidak valid.'
                )
              }
            >
              Konfirmasi Tolak
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
