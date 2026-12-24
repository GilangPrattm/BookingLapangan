'use client';

import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, Plus, Shield } from 'lucide-react';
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
import { ApiError, api } from '@/lib/api';
import { useCurrentUser } from '@/lib/auth-hooks';
import type { AdminAccountItem } from '@/types/admin';

export default function AdminAccountsPage() {
  const queryClient = useQueryClient();
  const { data: currentUser } = useCurrentUser();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminAccountItem | null>(null);
  const [nama, setNama] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [noHp, setNoHp] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'aktif' | 'nonaktif'>('aktif');
  const [saving, setSaving] = useState(false);

  const { data: admins = [], isLoading } = useQuery({
    queryKey: ['admin', 'admins'],
    queryFn: async () => (await api.get<AdminAccountItem[]>('/admin/admins')).data,
  });

  const openCreate = () => {
    setEditing(null);
    setNama('');
    setUsername('');
    setEmail('');
    setNoHp('');
    setPassword('');
    setStatus('aktif');
    setModalOpen(true);
  };

  const openEdit = (a: AdminAccountItem) => {
    setEditing(a);
    setNama(a.nama);
    setUsername(a.username);
    setEmail(a.email);
    setNoHp(a.no_hp ?? '');
    setPassword('');
    setStatus(a.status);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/admin/admins/${editing.id}`, {
          nama: nama.trim(),
          username: username.trim(),
          email: email.trim(),
          no_hp: noHp.trim() || null,
          status,
          ...(password ? { password } : {}),
        });
        toast.success('Akun admin diperbarui.');
      } else {
        await api.post('/admin/admins', {
          nama: nama.trim(),
          username: username.trim(),
          email: email.trim(),
          no_hp: noHp.trim() || null,
          password,
        });
        toast.success('Akun admin baru ditambahkan.');
      }
      setModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'admins'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menyimpan admin.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/admin/admins/${id}`);
      toast.success('Akun admin dihapus.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'admins'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus.');
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kelola Akun Admin"
        description="Tambah atau ubah administrator. Demi keamanan, admin tidak dapat menghapus dirinya sendiri."
        actions={
          <Button onClick={openCreate}>
            <Plus />
            Tambah Admin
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
                  <TableHead>Nama</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {admins.map((a) => {
                  const isSelf = currentUser?.id === a.id;
                  return (
                    <TableRow key={a.id}>
                      <TableCell className="text-xs font-semibold">
                        <span className="inline-flex items-center gap-1.5">
                          <Shield className="h-3.5 w-3.5 text-[#0b63d6]" />
                          {a.nama}
                          {isSelf && (
                            <Badge variant="secondary" className="text-[9px]">
                              Anda
                            </Badge>
                          )}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        @{a.username}
                      </TableCell>
                      <TableCell className="text-xs">{a.email}</TableCell>
                      <TableCell>
                        <AdminStatusBadge status={a.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => openEdit(a)}
                          >
                            <Edit />
                            Edit
                          </Button>
                          <ConfirmDeleteButton
                            disabled={isSelf}
                            title={`Hapus akun admin ${a.nama}?`}
                            onConfirm={() => handleDelete(a.id)}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit Admin ${editing.nama}` : 'Tambah Admin Baru'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Nama Lengkap</Label>
              <Input
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Username</Label>
                <Input
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">No. HP</Label>
                <Input value={noHp} onChange={(e) => setNoHp(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Email</Label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">
                {editing
                  ? 'Password Baru (Kosongkan jika tidak ubah)'
                  : 'Password (Min. 8 karakter)'}
              </Label>
              <Input
                type="password"
                required={!editing}
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {editing && (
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
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" loading={saving}>
                Simpan Admin
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
