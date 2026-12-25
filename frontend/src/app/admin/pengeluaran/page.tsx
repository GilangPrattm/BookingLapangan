'use client';

import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, Plus } from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminPagination,
  ConfirmDeleteButton,
} from '@/components/admin/AdminShared';
import { Badge } from '@/components/ui/badge';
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
import type { AdminPengeluaranItem } from '@/types/admin';

export default function AdminPengeluaranPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPengeluaranItem | null>(null);
  const [tanggal, setTanggal] = useState('');
  const [kategori, setKategori] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [jumlah, setJumlah] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: res, isLoading } = useQuery({
    queryKey: ['admin', 'pengeluaran', page],
    queryFn: async () =>
      api.get<AdminPengeluaranItem[]>(
        `/admin/pengeluaran?page=${page}&per_page=20`
      ),
  });

  const openCreate = () => {
    setEditing(null);
    setTanggal('');
    setKategori('Operasional');
    setKeterangan('');
    setJumlah('');
    setModalOpen(true);
  };

  const openEdit = (p: AdminPengeluaranItem) => {
    setEditing(p);
    setTanggal(p.tanggal ?? '');
    setKategori(p.kategori);
    setKeterangan(p.keterangan ?? '');
    setJumlah(String(p.jumlah));
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!tanggal) {
      toast.error('Tanggal pengeluaran wajib dipilih.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        tanggal,
        kategori: kategori.trim(),
        keterangan: keterangan.trim(),
        jumlah: Number(jumlah),
      };
      if (editing) {
        await api.put(`/admin/pengeluaran/${editing.id}`, payload);
        toast.success('Pengeluaran & laporan keuangan diperbarui!');
      } else {
        await api.post('/admin/pengeluaran', payload);
        toast.success('Pengeluaran dicatat & otomatis masuk laporan keuangan!');
      }
      setModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'pengeluaran'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'keuangan'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menyimpan pengeluaran.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/admin/pengeluaran/${id}`);
      toast.success('Pengeluaran & baris keuangan terkait dihapus.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'pengeluaran'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'keuangan'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus.');
    }
  };

  const summary = res?.meta?.summary as Record<string, number> | undefined;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Pengeluaran Arena"
        description="Setiap tambah, ubah, atau hapus pengeluaran otomatis tersinkron ke Laporan Keuangan."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs">
              Auto-Sync Keuangan Aktif
            </Badge>
            <Button onClick={openCreate}>
              <Plus />
              Catat Pengeluaran
            </Button>
          </div>
        }
      />

      {summary && (
        <div className="rounded-3xl border border-red-200 bg-red-50/70 p-5">
          <p className="text-xs font-semibold text-red-800">
            Total Pengeluaran Tercatat
          </p>
          <p className="mt-1 font-heading text-2xl font-extrabold text-red-700">
            {formatRupiah(summary.total_pengeluaran ?? 0)}
          </p>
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
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Keterangan</TableHead>
                  <TableHead>Jumlah</TableHead>
                  <TableHead>Input / Update</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(res?.data ?? []).map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">
                      {formatTanggalPendek(p.tanggal)}
                    </TableCell>
                    <TableCell className="text-xs font-semibold">
                      {p.kategori}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {p.keterangan ?? '-'}
                    </TableCell>
                    <TableCell className="text-xs font-bold text-red-600">
                      {formatRupiah(p.jumlah)}
                    </TableCell>
                    <TableCell className="text-[11px] text-slate-500">
                      {p.updated_by || p.input_by || '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => openEdit(p)}
                        >
                          <Edit />
                          Edit
                        </Button>
                        <ConfirmDeleteButton
                          description="Menghapus pengeluaran juga menghapus baris terkait di Laporan Keuangan."
                          onConfirm={() => handleDelete(p.id)}
                        />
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

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? 'Edit Pengeluaran' : 'Catat Pengeluaran Baru'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Tersinkron otomatis dengan tabel keuangan.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Tanggal</Label>
              <DatePicker
                value={tanggal}
                placeholder="Pilih tanggal..."
                onChange={setTanggal}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Kategori</Label>
              <Input
                required
                placeholder="Listrik / Air / Perawatan Net"
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Keterangan</Label>
              <Input
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Jumlah (Rp)</Label>
              <Input
                type="number"
                min={1}
                required
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" loading={saving}>
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
