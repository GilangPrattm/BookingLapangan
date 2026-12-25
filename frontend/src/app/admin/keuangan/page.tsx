'use client';

import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit } from 'lucide-react';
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
import type { AdminKeuanganItem } from '@/types/admin';

export default function AdminKeuanganPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [jenis, setJenis] = useState('');
  const [mulai, setMulai] = useState('');
  const [akhir, setAkhir] = useState('');

  const [editing, setEditing] = useState<AdminKeuanganItem | null>(null);
  const [editTanggal, setEditTanggal] = useState('');
  const [editKategori, setEditKategori] = useState('');
  const [editKeterangan, setEditKeterangan] = useState('');
  const [editJumlah, setEditJumlah] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: res, isLoading } = useQuery({
    queryKey: ['admin', 'keuangan', page, jenis, mulai, akhir],
    queryFn: async () => {
      const p = new URLSearchParams({ page: String(page), per_page: '20' });
      if (jenis) p.set('jenis', jenis);
      if (mulai) p.set('tanggal_mulai', mulai);
      if (akhir) p.set('tanggal_akhir', akhir);
      return api.get<AdminKeuanganItem[]>(`/admin/keuangan?${p.toString()}`);
    },
  });

  const openEdit = (item: AdminKeuanganItem) => {
    setEditing(item);
    setEditTanggal(item.tanggal ?? '');
    setEditKategori(item.kategori);
    setEditKeterangan(item.keterangan ?? '');
    setEditJumlah(String(item.jumlah));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editTanggal) {
      toast.error('Tanggal transaksi wajib dipilih.');
      return;
    }
    setSaving(true);
    try {
      await api.put(`/admin/keuangan/${editing.id}`, {
        tanggal: editTanggal,
        kategori: editKategori,
        keterangan: editKeterangan,
        jumlah: Number(editJumlah),
      });
      toast.success('Transaksi keuangan diperbarui & audit updated_by dicatat.');
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'keuangan'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal update.');
    } finally {
      setSaving(false);
    }
  };

  const summary = res?.meta?.summary as Record<string, number> | undefined;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Laporan Keuangan"
        description="Rekap pemasukan & pengeluaran tersinkron otomatis dari pembayaran valid, membership, dan pengeluaran."
      />

      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5">
            <p className="text-xs font-semibold text-emerald-800">
              Total Pemasukan
            </p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-emerald-700">
              {formatRupiah(summary.total_pemasukan ?? 0)}
            </p>
          </div>
          <div className="rounded-3xl border border-red-200 bg-red-50/70 p-5">
            <p className="text-xs font-semibold text-red-800">
              Total Pengeluaran
            </p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-red-700">
              {formatRupiah(summary.total_pengeluaran ?? 0)}
            </p>
          </div>
          <div className="rounded-3xl border border-[#0b63d6]/30 bg-[#e7f0ff]/70 p-5">
            <p className="text-xs font-semibold text-[#094ea8]">Saldo Bersih</p>
            <p className="mt-1 font-heading text-2xl font-extrabold text-[#0b63d6]">
              {formatRupiah(summary.saldo_bersih ?? 0)}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
        <select
          value={jenis}
          onChange={(e) => {
            setJenis(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-xl border border-input bg-white px-3 text-xs font-semibold"
        >
          <option value="">Semua Jenis</option>
          <option value="pemasukan">Pemasukan</option>
          <option value="pengeluaran">Pengeluaran</option>
        </select>
        <DatePicker
          value={mulai}
          max={akhir || undefined}
          clearable
          size="sm"
          displayFormat="short"
          placeholder="Dari tanggal"
          className="w-44"
          onChange={(val) => {
            setMulai(val);
            setPage(1);
          }}
        />
        <span className="text-xs text-slate-400">s/d</span>
        <DatePicker
          value={akhir}
          min={mulai || undefined}
          clearable
          size="sm"
          displayFormat="short"
          placeholder="Sampai tanggal"
          className="w-44"
          onChange={(val) => {
            setAkhir(val);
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
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Jenis</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Keterangan</TableHead>
                  <TableHead>Nominal</TableHead>
                  <TableHead>Diubah Oleh</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(res?.data ?? []).map((k) => (
                  <TableRow key={k.id}>
                    <TableCell className="font-mono text-xs">
                      {formatTanggalPendek(k.tanggal)}
                    </TableCell>
                    <TableCell>
                      <AdminStatusBadge
                        status={k.jenis === 'pemasukan' ? 'valid' : 'ditolak'}
                      />
                    </TableCell>
                    <TableCell className="text-xs font-semibold">
                      {k.kategori}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-slate-600">
                      {k.keterangan ?? '-'}
                    </TableCell>
                    <TableCell className="text-xs font-bold">
                      {formatRupiah(k.jumlah)}
                    </TableCell>
                    <TableCell className="text-[11px] text-slate-500">
                      {k.updated_by ?? '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => openEdit(k)}
                      >
                        <Edit />
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <AdminPagination meta={res?.meta} page={page} onPageChange={setPage} />

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Catatan Keuangan</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Tanggal</Label>
              <DatePicker
                value={editTanggal}
                placeholder="Pilih tanggal transaksi..."
                onChange={setEditTanggal}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Kategori</Label>
              <Input
                required
                value={editKategori}
                onChange={(e) => setEditKategori(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Keterangan</Label>
              <Input
                value={editKeterangan}
                onChange={(e) => setEditKeterangan(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Jumlah</Label>
              <Input
                type="number"
                min={0}
                required
                value={editJumlah}
                onChange={(e) => setEditJumlah(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(null)}
              >
                Batal
              </Button>
              <Button type="submit" loading={saving}>
                Simpan Perubahan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
