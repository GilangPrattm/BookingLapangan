'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminPagination,
  AdminStatusBadge,
  ConfirmDeleteButton,
} from '@/components/admin/AdminShared';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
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
import type { AdminUserItem } from '@/types/admin';

export default function AdminPenggunaPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');

  const { data: res, isLoading } = useQuery({
    queryKey: ['admin', 'users', page, q],
    queryFn: async () => {
      const p = new URLSearchParams({ page: String(page), per_page: '20' });
      if (q.trim()) p.set('q', q.trim());
      return api.get<AdminUserItem[]>(`/admin/users?${p.toString()}`);
    },
  });

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/admin/users/${id}`);
      toast.success('Akun pengguna berhasil dihapus.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus.');
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Daftar Pengguna"
        description="Kelola akun pelanggan reguler dan member terdaftar di SportField."
      />

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Cari nama, username, atau email..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-xl pl-9 text-xs"
          />
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-72 rounded-3xl" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama & Username</TableHead>
                  <TableHead>Email & No. HP</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Booking</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(res?.data ?? []).map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="text-xs">
                      <p className="font-semibold text-slate-900">{u.nama}</p>
                      <p className="text-[11px] text-slate-500">
                        @{u.username}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p>{u.email}</p>
                      <p className="text-[11px] text-slate-500">
                        {u.no_hp ?? '-'}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          u.role === 'member'
                            ? 'bg-[#facc15] font-bold text-slate-950'
                            : 'bg-[#e7f0ff] text-[#094ea8]'
                        }
                      >
                        {u.role.toUpperCase()}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-bold">
                      {u.bookings_count}x
                    </TableCell>
                    <TableCell>
                      <AdminStatusBadge status={u.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <ConfirmDeleteButton
                        title={`Hapus akun ${u.nama}?`}
                        onConfirm={() => handleDelete(u.id)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <AdminPagination meta={res?.meta} page={page} onPageChange={setPage} />
    </div>
  );
}
