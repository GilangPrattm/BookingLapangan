'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminPagination,
  ConfirmDeleteButton,
} from '@/components/admin/AdminShared';
import { Badge } from '@/components/ui/badge';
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
import { formatTanggalPendek } from '@/lib/format';
import type { AdminSaranItem } from '@/types/admin';

export default function AdminSaranPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const { data: res, isLoading } = useQuery({
    queryKey: ['admin', 'saran', page],
    queryFn: async () =>
      api.get<AdminSaranItem[]>(`/admin/saran?page=${page}&per_page=20`),
  });

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/admin/saran/${id}`);
      toast.success('Saran dihapus.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'saran'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus.');
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Saran & Testimoni Pengguna"
        description="Moderasi ulasan serta saran fasilitas dan pelayanan SportField."
      />

      {isLoading ? (
        <Skeleton className="h-72 rounded-3xl" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pengirim</TableHead>
                  <TableHead>Topik</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Pesan</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(res?.data ?? []).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="text-xs">
                      <p className="font-semibold text-slate-900">{s.nama}</p>
                      <p className="text-[11px] text-slate-500">
                        {s.email ?? '-'}{' '}
                        {s.is_anonim && (
                          <Badge variant="secondary" className="ml-1 text-[9px]">
                            Anonim
                          </Badge>
                        )}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs capitalize">
                      {s.kategori}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#d97706]">
                        <Star className="h-3.5 w-3.5 fill-[#facc15] text-[#d97706]" />
                        {s.rating}/5
                      </span>
                    </TableCell>
                    <TableCell className="max-w-md text-xs text-slate-700">
                      {s.pesan}
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatTanggalPendek(s.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <ConfirmDeleteButton onConfirm={() => handleDelete(s.id)} />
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
