'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Check, Crown, Eye, Plus, X } from 'lucide-react';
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
import { DatePicker } from '@/components/ui/date-picker';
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
import { Textarea } from '@/components/ui/textarea';
import { ApiError, api } from '@/lib/api';
import { formatRupiah, formatTanggalPendek } from '@/lib/format';
import type { AdminMemberItem, AdminUserItem } from '@/types/admin';
import type { Lapangan } from '@/types/api';

export default function AdminMemberPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [previewMember, setPreviewMember] = useState<AdminMemberItem | null>(
    null
  );
  const [rejectTarget, setRejectTarget] = useState<AdminMemberItem | null>(
    null
  );
  const [alasanPenolakan, setAlasanPenolakan] = useState('');
  const [processing, setProcessing] = useState(false);

  // Modal Tambah Member Manual
  const [addOpen, setAddOpen] = useState(false);
  const [userId, setUserId] = useState('');
  const [lapanganId, setLapanganId] = useState('');
  const [durasiBulan, setDurasiBulan] = useState('1');
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [method, setMethod] = useState('tunai');

  const { data: res, isLoading } = useQuery({
    queryKey: ['admin', 'members', page],
    queryFn: async () =>
      api.get<AdminMemberItem[]>(`/admin/members?page=${page}&per_page=15`),
  });

  const { data: usersRes } = useQuery({
    queryKey: ['admin', 'users', 'for-member'],
    queryFn: async () => api.get<AdminUserItem[]>('/admin/users?per_page=100'),
    enabled: addOpen,
  });

  const { data: lapangans = [] } = useQuery({
    queryKey: ['admin', 'lapangan'],
    queryFn: async () => (await api.get<Lapangan[]>('/admin/lapangan')).data,
    enabled: addOpen,
  });

  const handleValidate = async (id: number) => {
    setProcessing(true);
    try {
      await api.post(`/admin/members/${id}/validate`, {});
      toast.success('Member diaktifkan & tercatat di Keuangan!');
      setPreviewMember(null);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'members'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'keuangan'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal validasi member.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget || alasanPenolakan.trim().length < 3) {
      toast.error('Alasan penolakan wajib diisi.');
      return;
    }

    setProcessing(true);
    try {
      await api.post(`/admin/members/${rejectTarget.id}/reject`, {
        alasan_penolakan: alasanPenolakan.trim(),
      });
      toast.success('Pendaftaran member ditolak & slot jadwal telah dilepas.');
      setRejectTarget(null);
      setAlasanPenolakan('');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'members'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menolak member.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleCreateManual = async (e: FormEvent) => {
    e.preventDefault();
    if (!tanggalMulai) {
      toast.error('Tanggal mulai member wajib dipilih.');
      return;
    }
    setProcessing(true);
    try {
      await api.post('/admin/members', {
        user_id: Number(userId),
        lapangan_id: Number(lapanganId),
        durasi_bulan: Number(durasiBulan),
        tanggal_mulai: tanggalMulai,
        method,
      });
      toast.success('Member manual berhasil ditambahkan & aktif!');
      setAddOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'members'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'keuangan'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menambah member manual.'
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Manajemen Member VIP"
        description="Validasi atau tolak pendaftaran member pending serta tambahkan member secara manual."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/admin/member/jadwal" />}
            >
              <CalendarDays />
              Kelola Jadwal Member
            </Button>
            <Button variant="vip" size="sm" onClick={() => setAddOpen(true)}>
              <Plus />
              Tambah Member Manual
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <Skeleton className="h-72 rounded-3xl" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kode Member</TableHead>
                  <TableHead>Pengguna</TableHead>
                  <TableHead>Lapangan & Paket</TableHead>
                  <TableHead>Masa Aktif</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(res?.data ?? []).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-mono text-xs font-bold text-[#d97706]">
                      <span className="inline-flex items-center gap-1">
                        <Crown className="h-3.5 w-3.5" />
                        {m.kode_member}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-semibold text-slate-900">
                        {m.user?.nama}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        @{m.user?.username}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-medium">{m.lapangan?.nama_lapangan}</p>
                      <p className="text-[11px] text-slate-500">
                        {m.durasi_bulan} Bulan ({m.total_sesi} sesi)
                      </p>
                    </TableCell>
                    <TableCell className="font-mono text-[11px]">
                      {formatTanggalPendek(m.tanggal_mulai)} –{' '}
                      {formatTanggalPendek(m.tanggal_berakhir)}
                    </TableCell>
                    <TableCell className="text-xs font-bold">
                      {formatRupiah(m.total_bayar)}
                    </TableCell>
                    <TableCell>
                      <AdminStatusBadge status={m.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {m.bukti_pembayaran_url && (
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => setPreviewMember(m)}
                          >
                            <Eye />
                            Bukti
                          </Button>
                        )}
                        {m.status === 'pending' && (
                          <>
                            <Button
                              variant="vip"
                              size="xs"
                              disabled={processing}
                              onClick={() => handleValidate(m.id)}
                            >
                              <Check />
                              Validasi
                            </Button>
                            <Button
                              variant="destructive"
                              size="xs"
                              disabled={processing}
                              onClick={() => {
                                setAlasanPenolakan('');
                                setRejectTarget(m);
                              }}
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

      {/* Preview Bukti Transfer Member */}
      <Dialog
        open={Boolean(previewMember)}
        onOpenChange={(open) => {
          if (!open) setPreviewMember(null);
        }}
      >
        <DialogContent className="rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Bukti Bayar {previewMember?.kode_member}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {previewMember?.user?.nama} ·{' '}
              {formatRupiah(previewMember?.total_bayar)}
            </DialogDescription>
          </DialogHeader>
          {previewMember?.bukti_pembayaran_url && (
            <img
              src={previewMember.bukti_pembayaran_url}
              alt="Bukti bayar member"
              className="max-h-80 w-full rounded-xl border object-contain"
            />
          )}
          {previewMember?.status === 'pending' && (
            <DialogFooter>
              <Button
                variant="destructive"
                onClick={() => {
                  const t = previewMember;
                  setPreviewMember(null);
                  setRejectTarget(t);
                }}
              >
                Tolak
              </Button>
              <Button
                variant="vip"
                loading={processing}
                onClick={() => previewMember && handleValidate(previewMember.id)}
              >
                Validasi & Aktifkan VIP
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* Tolak Member */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tolak Pendaftaran {rejectTarget?.kode_member}</DialogTitle>
            <DialogDescription className="text-xs">
              Status berubah menjadi ditolak dan seluruh slot yang dipilih
              dilepas kembali.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Alasan Penolakan</Label>
            <Textarea
              rows={3}
              placeholder="Contoh: Bukti transfer buram atau belum diterima"
              value={alasanPenolakan}
              onChange={(e) => setAlasanPenolakan(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              loading={processing}
              onClick={handleReject}
            >
              Tolak & Lepas Slot
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tambah Member Manual */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Member VIP Manual</DialogTitle>
            <DialogDescription className="text-xs">
              Otomatis mengaktifkan role member & mencatat pemasukan ke keuangan.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateManual} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Pelanggan</Label>
              <select
                required
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
              >
                <option value="">Pilih Pengguna...</option>
                {(usersRes?.data ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nama} (@{u.username})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Lapangan</Label>
              <select
                required
                value={lapanganId}
                onChange={(e) => setLapanganId(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
              >
                <option value="">Pilih Lapangan...</option>
                {lapangans
                  .filter((l) => l.status === 'aktif')
                  .map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nama_lapangan} ({formatRupiah(l.harga_per_jam_member)}/sesi)
                    </option>
                  ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Durasi Paket</Label>
                <select
                  value={durasiBulan}
                  onChange={(e) => setDurasiBulan(e.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
                >
                  <option value="1">1 Bulan (4 sesi)</option>
                  <option value="2">2 Bulan (8 sesi)</option>
                  <option value="3">3 Bulan (12 sesi)</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Tanggal Mulai</Label>
                <DatePicker
                  tone="vip"
                  value={tanggalMulai}
                  placeholder="Pilih tanggal mulai..."
                  onChange={setTanggalMulai}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Metode Bayar</Label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
              >
                <option value="tunai">Tunai</option>
                <option value="qris">QRIS</option>
                <option value="bank_transfer">Transfer Bank</option>
              </select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" variant="vip" loading={processing}>
                Simpan & Aktifkan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
