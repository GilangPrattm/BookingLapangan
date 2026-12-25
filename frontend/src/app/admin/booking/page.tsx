'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cn } from 'cn';
import {
  Eye,
  Plus,
  Printer,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminPagination,
  AdminStatusBadge,
} from '@/components/admin/AdminShared';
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
import { formatRupiah, formatTanggalPendek } from '@/lib/format';
import type { AdminBookingListItem, AdminSlotMatrixItem } from '@/types/admin';
import type { Lapangan, Produk } from '@/types/api';

export default function AdminBookingPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [tanggalFilter, setTanggalFilter] = useState('');

  // Modal Walk-In
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [wiCourtId, setWiCourtId] = useState<number | null>(null);
  const [wiTanggal, setWiTanggal] = useState('');
  const [wiSlotIds, setWiSlotIds] = useState<number[]>([]);
  const [wiProdukQty, setWiProdukQty] = useState<Record<number, number>>({});
  const [wiMethod, setWiMethod] = useState<'tunai' | 'qris' | 'bank_transfer'>('tunai');
  const [wiSubmitting, setWiSubmitting] = useState(false);

  const { data: bookingRes, isLoading } = useQuery({
    queryKey: ['admin', 'bookings', page, statusFilter, searchQ, tanggalFilter],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        per_page: '15',
      });
      if (statusFilter) params.set('status', statusFilter);
      if (searchQ.trim()) params.set('q', searchQ.trim());
      if (tanggalFilter) params.set('tanggal', tanggalFilter);
      return api.get<AdminBookingListItem[]>(`/admin/bookings?${params.toString()}`);
    },
  });

  const { data: lapangans = [] } = useQuery({
    queryKey: ['admin', 'lapangan'],
    queryFn: async () => (await api.get<Lapangan[]>('/admin/lapangan')).data,
  });

  const { data: produks = [] } = useQuery({
    queryKey: ['admin', 'produk'],
    queryFn: async () => (await api.get<Produk[]>('/admin/produk')).data,
  });

  const activeWiCourt = wiCourtId ?? lapangans[0]?.id ?? null;

  const { data: wiSlots } = useQuery({
    queryKey: ['admin', 'walkin-slots', activeWiCourt, wiTanggal],
    queryFn: async () => {
      const res = await api.get<{ slots: AdminSlotMatrixItem[] }>(
        `/admin/jadwal/slots?lapangan_id=${activeWiCourt}&tanggal=${encodeURIComponent(wiTanggal)}`
      );
      return res.data.slots;
    },
    enabled: Boolean(walkInOpen && activeWiCourt && wiTanggal),
  });

  const toggleWiSlot = (jadwalWaktuId: number) => {
    setWiSlotIds((prev) =>
      prev.includes(jadwalWaktuId)
        ? prev.filter((id) => id !== jadwalWaktuId)
        : [...prev, jadwalWaktuId]
    );
  };

  const handleSubmitWalkIn = async () => {
    if (!activeWiCourt || !wiTanggal || wiSlotIds.length === 0) {
      toast.error('Pilih lapangan, tanggal, dan minimal 1 slot berurutan.');
      return;
    }

    const produkPayload = Object.entries(wiProdukQty)
      .filter(([, qty]) => qty > 0)
      .map(([produk_id, qty]) => ({ produk_id: Number(produk_id), qty }));

    setWiSubmitting(true);
    try {
      await api.post('/admin/bookings/walk-in', {
        lapangan_id: activeWiCourt,
        tanggal: wiTanggal,
        jadwal_waktu_ids: wiSlotIds,
        produk: produkPayload,
        method: wiMethod,
      });
      toast.success('Booking walk-in berhasil dicatat (Lunas & tercatat di Keuangan).');
      setWalkInOpen(false);
      setWiSlotIds([]);
      setWiProdukQty({});
      await queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'keuangan'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal membuat booking walk-in.'
      );
    } finally {
      setWiSubmitting(false);
    }
  };

  const summary = bookingRes?.meta?.summary as Record<string, number> | undefined;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Daftar Booking & Walk-In"
        description="Kelola pemesanan reguler, member, dan input pelanggan datang langsung (Walk-In)."
        actions={
          <Button
            onClick={() => {
              setWiSlotIds([]);
              setWalkInOpen(true);
            }}
          >
            <Plus />
            Buat Booking Walk-In
          </Button>
        }
      />

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: 'Total Booking', val: summary.total_booking ?? 0 },
            { label: 'Menunggu', val: summary.menunggu ?? 0 },
            { label: 'Belum Lunas (DP)', val: summary.belum_lunas ?? 0 },
            { label: 'Disetujui (Lunas)', val: summary.disetujui ?? 0 },
            { label: 'Selesai', val: summary.selesai ?? 0 },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-2xl border border-slate-200/80 bg-white p-3.5"
            >
              <p className="text-[11px] font-medium text-slate-500">{s.label}</p>
              <p className="mt-1 font-heading text-lg font-extrabold text-slate-900">
                {s.val}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Cari kode booking atau nama pelanggan..."
            value={searchQ}
            onChange={(e) => {
              setSearchQ(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-xl pl-9 text-xs"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-xl border border-input bg-white px-3 text-xs font-medium"
        >
          <option value="">Semua Status</option>
          <option value="menunggu">Menunggu</option>
          <option value="belum_lunas">Belum Lunas</option>
          <option value="disetujui">Disetujui</option>
          <option value="selesai">Selesai</option>
          <option value="ditolak">Ditolak</option>
          <option value="dibatalkan">Dibatalkan</option>
        </select>

        <DatePicker
          value={tanggalFilter}
          clearable
          size="sm"
          displayFormat="short"
          placeholder="Filter tanggal..."
          className="w-44"
          onChange={(val) => {
            setTanggalFilter(val);
            setPage(1);
          }}
        />
      </div>

      {isLoading ? (
        <Skeleton className="h-72 rounded-3xl" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kode Booking</TableHead>
                  <TableHead>Tipe</TableHead>
                  <TableHead>Pelanggan</TableHead>
                  <TableHead>Lapangan</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(bookingRes?.data ?? []).map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs font-bold text-[#0b63d6]">
                      {b.kode_booking}
                    </TableCell>
                    <TableCell className="text-xs uppercase">
                      {b.tipe_booking}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {b.user?.nama ?? 'Walk-In'}
                    </TableCell>
                    <TableCell className="text-xs">{b.nama_lapangan}</TableCell>
                    <TableCell className="text-xs">
                      {formatTanggalPendek(b.tanggal)}
                    </TableCell>
                    <TableCell className="text-xs font-semibold">
                      {formatRupiah(b.total_amount)}
                    </TableCell>
                    <TableCell>
                      <AdminStatusBadge status={b.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          render={<Link href={`/admin/booking/${b.id}`} />}
                        >
                          <Eye />
                          Detail
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          render={<Link href={`/admin/booking/${b.id}/invoice`} />}
                          aria-label="Cetak Invoice"
                        >
                          <Printer />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <AdminPagination
        meta={bookingRes?.meta}
        page={page}
        onPageChange={setPage}
      />

      {/* Modal Booking Walk-In */}
      <Dialog open={walkInOpen} onOpenChange={setWalkInOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold">
              Buat Booking Walk-In (Kasir)
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Pilih slot jam berurutan. Status langsung lunas & otomatis masuk
              laporan keuangan.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Lapangan</Label>
                <select
                  value={activeWiCourt ?? ''}
                  onChange={(e) => {
                    setWiCourtId(Number(e.target.value));
                    setWiSlotIds([]);
                  }}
                  className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
                >
                  {lapangans
                    .filter((l) => l.status === 'aktif')
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.nama_lapangan} ({formatRupiah(l.harga_per_jam)}/jam)
                      </option>
                    ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Tanggal Main</Label>
                <DatePicker
                  value={wiTanggal}
                  placeholder="Pilih tanggal main..."
                  onChange={(val) => {
                    setWiTanggal(val);
                    setWiSlotIds([]);
                  }}
                />
              </div>
            </div>

            {wiTanggal && (
              <div className="space-y-2">
                <Label className="text-xs font-semibold">
                  Pilih Slot Jam Berurutan ({wiSlotIds.length} dipilih)
                </Label>
                <div className="grid max-h-44 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
                  {(wiSlots ?? [])
                    .filter((s) => s.status === 'tersedia')
                    .map((s) => {
                      const active = wiSlotIds.includes(s.jadwal_waktu_id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleWiSlot(s.jadwal_waktu_id)}
                          className={cn(
                            'cursor-pointer rounded-xl border p-2 font-mono text-xs font-semibold transition',
                            active
                              ? 'border-[#0b63d6] bg-[#e7f0ff] text-[#094ea8] ring-2 ring-[#0b63d6]/30'
                              : 'border-slate-200 hover:border-[#0b63d6]/40'
                          )}
                        >
                          {s.jam_display}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label className="text-xs font-semibold">
                Produk Tambahan (Opsional)
              </Label>
              <div className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                {produks
                  .filter((p) => p.status === 'aktif')
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium">
                        {p.nama_produk} ({formatRupiah(p.harga)})
                      </span>
                      <Input
                        type="number"
                        min={0}
                        max={50}
                        value={wiProdukQty[p.id] ?? 0}
                        onChange={(e) =>
                          setWiProdukQty((prev) => ({
                            ...prev,
                            [p.id]: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="h-7 w-14 text-center font-mono text-xs"
                      />
                    </div>
                  ))}
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Metode Pembayaran</Label>
              <select
                value={wiMethod}
                onChange={(e) =>
                  setWiMethod(
                    e.target.value as 'tunai' | 'qris' | 'bank_transfer'
                  )
                }
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
              >
                <option value="tunai">Tunai (Cash)</option>
                <option value="qris">QRIS</option>
                <option value="bank_transfer">Transfer Bank</option>
              </select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setWalkInOpen(false)}>
              Batal
            </Button>
            <Button
              loading={wiSubmitting}
              loadingText="Membuat Walk-In..."
              onClick={handleSubmitWalkIn}
            >
              Simpan & Lunasi Walk-In
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
