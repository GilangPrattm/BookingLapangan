'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, Package, Plus, Upload } from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminStatusBadge,
  ConfirmDeleteButton,
} from '@/components/admin/AdminShared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';
import { ApiError, api } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import type { Produk } from '@/types/api';

export default function AdminProdukPage() {
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Produk | null>(null);
  const [namaProduk, setNamaProduk] = useState('');
  const [harga, setHarga] = useState('15000');
  const [kategori, setKategori] = useState('Alat');
  const [deskripsi, setDeskripsi] = useState('');
  const [status, setStatus] = useState<'aktif' | 'nonaktif'>('aktif');
  const [foto, setFoto] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: produks = [], isLoading } = useQuery({
    queryKey: ['admin', 'produk'],
    queryFn: async () => (await api.get<Produk[]>('/admin/produk')).data,
  });

  const openCreate = () => {
    setEditing(null);
    setNamaProduk('');
    setHarga('15000');
    setKategori('Alat');
    setDeskripsi('');
    setStatus('aktif');
    setFoto(null);
    setModalOpen(true);
  };

  const openEdit = (p: Produk) => {
    setEditing(p);
    setNamaProduk(p.nama_produk);
    setHarga(String(p.harga));
    setKategori(p.kategori ?? 'Alat');
    setDeskripsi(p.deskripsi ?? '');
    setStatus(p.status);
    setFoto(null);
    setModalOpen(true);
  };

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (picked) setFoto(picked);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('nama_produk', namaProduk.trim());
    fd.append('harga', harga);
    fd.append('kategori', kategori.trim());
    fd.append('deskripsi', deskripsi.trim());
    fd.append('status', status);
    if (foto) fd.append('foto', foto);

    setSaving(true);
    try {
      if (editing) {
        await api.post(`/admin/produk/${editing.id}`, fd);
        toast.success('Produk berhasil diperbarui.');
      } else {
        await api.post('/admin/produk', fd);
        toast.success('Produk berhasil ditambahkan.');
      }
      setModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'produk'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menyimpan produk.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/admin/produk/${id}`);
      toast.success('Produk dihapus.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'produk'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus.');
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Manajemen Produk Tambahan"
        description="Kelola sewa raket, kok, minuman, dan perlengkapan badminton."
        actions={
          <Button onClick={openCreate}>
            <Plus />
            Tambah Produk
          </Button>
        }
      />

      {isLoading ? (
        <Skeleton className="h-64 rounded-3xl" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produk</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Harga</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {produks.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-xs font-semibold">
                      <span className="inline-flex items-center gap-2">
                        <Package className="h-4 w-4 text-[#0b63d6]" />
                        {p.nama_produk}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-[10px]">
                        {p.kategori ?? '-'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-bold text-[#0b63d6]">
                      {formatRupiah(p.harga)}
                    </TableCell>
                    <TableCell>
                      <AdminStatusBadge status={p.status} />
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

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit ${editing.nama_produk}` : 'Tambah Produk Baru'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Nama Produk</Label>
              <Input
                required
                value={namaProduk}
                onChange={(e) => setNamaProduk(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Harga</Label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={harga}
                  onChange={(e) => setHarga(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Kategori</Label>
                <Input
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Status</Label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as 'aktif' | 'nonaktif')
                }
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Deskripsi</Label>
              <Textarea
                rows={2}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs">
              <Upload className="h-4 w-4 text-[#0b63d6]" />
              <span>{foto ? foto.name : 'Upload Foto Produk (Opsional)'}</span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                onChange={handleFile}
                className="sr-only"
              />
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" loading={saving}>
                Simpan Produk
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
