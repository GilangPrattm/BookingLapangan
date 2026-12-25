'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cn } from 'cn';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Printer,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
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
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, api } from '@/lib/api';
import { formatRupiah, formatTanggalIndo } from '@/lib/format';
import type { AdminBookingDetail, AdminSlotMatrixItem } from '@/types/admin';

export default function AdminBookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [selectedWaktuIds, setSelectedWaktuIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  const { data: booking, isLoading } = useQuery({
    queryKey: ['admin', 'bookings', id],
    queryFn: async () => {
      const res = await api.get<AdminBookingDetail>(`/admin/bookings/${id}`);
      return res.data;
    },
    enabled: Boolean(id),
  });

  const { data: slotsForReschedule = [] } = useQuery({
    queryKey: ['admin', 'reschedule-slots', booking?.lapangan?.id, newDate],
    queryFn: async () => {
      const res = await api.get<{ slots: AdminSlotMatrixItem[] }>(
        `/admin/jadwal/slots?lapangan_id=${booking?.lapangan?.id}&tanggal=${encodeURIComponent(newDate)}`
      );
      return res.data.slots;
    },
    enabled: Boolean(rescheduleOpen && booking?.lapangan?.id && newDate),
  });

  const handleSettle = async () => {
    setSaving(true);
    try {
      await api.post(`/admin/bookings/${id}/settle`, { method: 'tunai' });
      toast.success('Sisa tagihan berhasil dilunasi (Tunai) & masuk keuangan.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'keuangan'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal melunasi.');
    } finally {
      setSaving(false);
    }
  };

  const handleReschedule = async () => {
    if (!newDate || selectedWaktuIds.length === 0) {
      toast.error('Pilih tanggal & slot baru.');
      return;
    }

    setSaving(true);
    try {
      await api.post(`/admin/bookings/${id}/reschedule`, {
        tanggal_baru: newDate,
        jadwal_waktu_ids: selectedWaktuIds,
      });
      toast.success('Jadwal booking berhasil diubah oleh admin.');
      setRescheduleOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'bookings', id] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal reschedule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`Detail Booking ${booking?.kode_booking ?? ''}`}
        description={
          booking
            ? `${booking.lapangan?.nama_lapangan} · ${formatTanggalIndo(booking.tanggal, true)}`
            : undefined
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" render={<Link href="/admin/booking" />}>
              <ArrowLeft />
              Kembali
            </Button>
            <Button
              variant="outline"
              size="sm"
              render={<Link href={`/admin/booking/${id}/invoice`} />}
            >
              <Printer />
              Cetak Invoice A4
            </Button>
            {booking && booking.remaining_amount > 0 && (
              <Button size="sm" onClick={handleSettle} disabled={saving}>
                <CheckCircle2 />
                Lunasi Tunai ({formatRupiah(booking.remaining_amount)})
              </Button>
            )}
            {booking && (
              <Button
                size="sm"
                className="bg-[#ff6b00] text-white hover:bg-[#e86200]"
                onClick={() => {
                  setNewDate(booking.tanggal ?? '');
                  setSelectedWaktuIds([]);
                  setRescheduleOpen(true);
                }}
              >
                <CalendarClock />
                Reschedule Admin
              </Button>
            )}
          </div>
        }
      />

      {isLoading || !booking ? (
        <Skeleton className="h-72 rounded-3xl" />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-base font-bold text-slate-900">
                  Informasi Pelanggan & Status
                </h2>
                <div className="flex gap-2">
                  <AdminStatusBadge status={booking.status} />
                  <AdminStatusBadge status={booking.payment_status} />
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-slate-500">Pelanggan</p>
                  <p className="font-bold text-slate-900">
                    {booking.user?.nama ?? 'Walk-In'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">No. HP</p>
                  <p className="font-semibold">{booking.user?.no_hp ?? '-'}</p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-white p-6">
              <h2 className="mb-3 font-heading text-base font-bold text-slate-900">
                Slot Jadwal & Produk Tambahan
              </h2>
              <div className="space-y-2 text-xs">
                {booking.slots.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2"
                  >
                    <span className="font-mono font-bold">{s.jam_display}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">
                        {formatRupiah(s.harga)}
                      </span>
                      <AdminStatusBadge status={s.status} />
                    </div>
                  </div>
                ))}
                {booking.produk.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl bg-[#f8fbff] px-3 py-2"
                  >
                    <span>
                      {p.nama_produk} x{p.qty}
                    </span>
                    <span className="font-semibold">
                      {formatRupiah(p.subtotal)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6">
              <h2 className="font-heading text-base font-bold text-slate-900">
                Rincian Keuangan Booking
              </h2>
              <div className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Tagihan</span>
                  <span className="font-bold">
                    {formatRupiah(booking.total_amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">DP Tercatat</span>
                  <span>{formatRupiah(booking.dp_amount)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 font-bold text-[#0b63d6]">
                  <span>Sisa Tagihan</span>
                  <span>{formatRupiah(booking.remaining_amount)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Reschedule Admin */}
      <Dialog open={rescheduleOpen} onOpenChange={setRescheduleOpen}>
        <DialogContent className="rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Reschedule Booking (Admin)</DialogTitle>
            <DialogDescription className="text-xs">
              Slot lama akan dilepas dan total tagihan dihitung ulang otomatis.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Tanggal Baru</Label>
              <DatePicker
                value={newDate}
                placeholder="Pilih tanggal baru..."
                onChange={(val) => {
                  setNewDate(val);
                  setSelectedWaktuIds([]);
                }}
              />
            </div>

            <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
              {slotsForReschedule
                .filter((s) => s.status === 'tersedia')
                .map((s) => {
                  const active = selectedWaktuIds.includes(s.jadwal_waktu_id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        setSelectedWaktuIds((prev) =>
                          prev.includes(s.jadwal_waktu_id)
                            ? prev.filter((x) => x !== s.jadwal_waktu_id)
                            : [...prev, s.jadwal_waktu_id]
                        )
                      }
                      className={cn(
                        'cursor-pointer rounded-xl border p-2 font-mono text-xs font-semibold',
                        active
                          ? 'border-[#0b63d6] bg-[#e7f0ff] text-[#094ea8]'
                          : 'border-slate-200'
                      )}
                    >
                      {s.jam_display}
                    </button>
                  );
                })}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setRescheduleOpen(false)}>
              Batal
            </Button>
            <Button
              loading={saving}
              loadingText="Menyimpan..."
              onClick={handleReschedule}
            >
              Simpan Reschedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
