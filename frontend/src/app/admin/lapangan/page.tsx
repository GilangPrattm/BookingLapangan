'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cn } from 'cn';
import { Edit, Plus, Trophy, Upload } from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminStatusBadge,
  ConfirmDeleteButton,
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
import { Textarea } from '@/components/ui/textarea';
import { ApiError, api } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import type { Lapangan } from '@/types/api';

export default function AdminLapanganPage() {
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Lapangan | null>(null);
  const [nama, setNama] = useState('');
  const [tipe, setTipe] = useState('VIP');
  const [harga, setHarga] = useState('45000');
  const [hargaMember, setHargaMember] = useState('25000');
  const [deskripsi, setDeskripsi] = useState('');
  const [status, setStatus] = useState<'aktif' | 'nonaktif'>('aktif');
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: lapangans = [], isLoading } = useQuery({
    queryKey: ['admin', 'lapangan'],
    queryFn: async () => {
      const res = await api.get<Lapangan[]>('/admin/lapangan');
      return res.data;
    },
  });

  const openCreate = () => {
    setEditing(null);
    setNama('');
    setTipe('Reguler');
    setHarga('40000');
    setHargaMember('25000');
    setDeskripsi('');
    setStatus('aktif');
    setFotoFile(null);
    setModalOpen(true);
  };

  const openEdit = (lap: Lapangan) => {
    setEditing(lap);
    setNama(lap.nama_lapangan);
    setTipe(lap.tipe);
    setHarga(String(lap.harga_per_jam));
    setHargaMember(String(lap.harga_per_jam_member));
    setDeskripsi(lap.deskripsi ?? '');
    setStatus(lap.status);
    setFotoFile(null);
    setModalOpen(true);
  };

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
      toast.error('Foto harus JPG, PNG, atau WEBP.');
      return;
    }
    setFotoFile(f);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('nama_lapangan', nama.trim());
    fd.append('tipe', tipe.trim());
    fd.append('harga_per_jam', harga);
    fd.append('harga_per_jam_member', hargaMember);
    fd.append('deskripsi', deskripsi.trim());
    fd.append('status', status);
    if (fotoFile) {
      fd.append('foto', fotoFile);
    }

    setSaving(true);
    try {
      if (editing) {
        await api.post(`/admin/lapangan/${editing.id}`, fd);
        toast.success('Lapangan berhasil diperbarui.');
      } else {
        await api.post('/admin/lapangan', fd);
        toast.success('Lapangan baru berhasil ditambahkan.');
      }
      setModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'lapangan'] });
      await queryClient.invalidateQueries({ queryKey: ['public', 'lapangan'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menyimpan lapangan.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/admin/lapangan/${id}`);
      toast.success('Lapangan berhasil dihapus.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'lapangan'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menghapus lapangan.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Manajemen Lapangan"
        description="Kelola daftar lapangan, foto arena, tarif reguler & tarif member VIP."
        actions={
          <Button onClick={openCreate}>
            <Plus />
            Tambah Lapangan
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-72 rounded-3xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {lapangans.map((lap) => (
            <div
              key={lap.id}
              className="sf-card-interactive flex flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white"
            >
              <div className="relative h-40 bg-gradient-to-br from-[#0b63d6] to-[#094ea8]">
                {lap.foto ? (
                  <img
                    src={lap.foto}
                    alt={lap.nama_lapangan}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="sf-court-grid flex h-full w-full items-center justify-center text-[#facc15]">
                    <Trophy className="h-10 w-10" />
                  </div>
                )}
                <div className="absolute top-3 right-3">
                  <AdminStatusBadge status={lap.status} />
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-heading text-base font-bold text-slate-900">
                    {lap.nama_lapangan}
                  </h2>
                  <span
                    className={cn(
                      'rounded-lg px-2 py-0.5 text-[10px] font-bold',
                      lap.tipe.toLowerCase().includes('vip')
                        ? 'bg-[#facc15] text-slate-950'
                        : 'bg-[#e7f0ff] text-[#094ea8]'
                    )}
                  >
                    {lap.tipe}
                  </span>
                </div>

                <p className="mt-1 line-clamp-2 flex-1 text-xs text-slate-500">
                  {lap.deskripsi || 'Tanpa deskripsi.'}
                </p>

                <div className="mt-3 space-y-1 rounded-xl bg-slate-50 p-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Reguler</span>
                    <span className="font-bold text-[#0b63d6]">
                      {formatRupiah(lap.harga_per_jam)}/jam
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-700">Member VIP</span>
                    <span className="font-bold text-[#d97706]">
                      {formatRupiah(lap.harga_per_jam_member)}/jam
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="xs"
                    className="flex-1"
                    onClick={() => openEdit(lap)}
                  >
                    <Edit />
                    Edit
                  </Button>
                  <ConfirmDeleteButton
                    title={`Hapus ${lap.nama_lapangan}?`}
                    description="Lapangan dengan booking aktif tidak dapat dihapus. Ubah status menjadi nonaktif saja bila masih dipakai."
                    onConfirm={() => handleDelete(lap.id)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold">
              {editing ? `Edit ${editing.nama_lapangan}` : 'Tambah Lapangan Baru'}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Tarif perubahan langsung berlaku pada pemesanan baru berikutnya.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Nama Lapangan</Label>
                <Input
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Lapangan 1"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Tipe</Label>
                <Input
                  required
                  value={tipe}
                  onChange={(e) => setTipe(e.target.value)}
                  placeholder="VIP / Reguler"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">
                  Harga Reguler / Jam
                </Label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={harga}
                  onChange={(e) => setHarga(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">
                  Harga Member / Jam
                </Label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={hargaMember}
                  onChange={(e) => setHargaMember(e.target.value)}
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
                rows={3}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:border-[#0b63d6]">
              <Upload className="h-4 w-4 text-[#0b63d6]" />
              <span>
                {fotoFile ? fotoFile.name : 'Upload Foto Lapangan (Opsional)'}
              </span>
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
              <Button type="submit" loading={saving} loadingText="Menyimpan...">
                Simpan Lapangan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
