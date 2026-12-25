'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus } from 'lucide-react';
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
import { ApiError, api } from '@/lib/api';
import { formatTanggalPendek } from '@/lib/format';
import type {
  AdminJadwalWaktuItem,
  AdminMemberItem,
  AdminMemberJadwalItem,
} from '@/types/admin';

export default function AdminMemberJadwalPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [memberId, setMemberId] = useState('');
  const [tanggalBooking, setTanggalBooking] = useState('');
  const [waktuId, setWaktuId] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: res, isLoading } = useQuery({
    queryKey: ['admin', 'member-jadwals', page],
    queryFn: async () =>
      api.get<AdminMemberJadwalItem[]>(
        `/admin/member-jadwals?page=${page}&per_page=20`
      ),
  });

  const { data: activeMembersRes } = useQuery({
    queryKey: ['admin', 'members', 'aktif-only'],
    queryFn: async () =>
      api.get<AdminMemberItem[]>('/admin/members?per_page=100'),
    enabled: addOpen,
  });

  const activeMembers = (activeMembersRes?.data ?? []).filter(
    (m) => m.status === 'aktif'
  );
  const selectedMember = activeMembers.find((m) => String(m.id) === memberId);

  const { data: waktuOptions = [] } = useQuery({
    queryKey: [
      'admin',
      'jadwal',
      'waktu',
      selectedMember?.lapangan?.id,
    ],
    queryFn: async () =>
      (
        await api.get<AdminJadwalWaktuItem[]>(
          `/admin/jadwal/waktu?lapangan_id=${selectedMember?.lapangan?.id}`
        )
      ).data,
    enabled: Boolean(addOpen && selectedMember?.lapangan?.id),
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!tanggalBooking) {
      toast.error('Tanggal main wajib dipilih.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/admin/member-jadwals', {
        member_id: Number(memberId),
        tanggal_booking: tanggalBooking,
        jadwal_waktu_id: Number(waktuId),
      });
      toast.success('Jadwal member berhasil ditambahkan.');
      setAddOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'member-jadwals'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menambah jadwal member.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Jadwal Member VIP"
        description="Kelola sesi bermain member aktif (validasi masa aktif paket & 1x/minggu ISO)."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/admin/member" />}
            >
              <ArrowLeft />
              Daftar Member
            </Button>
            <Button variant="vip" size="sm" onClick={() => setAddOpen(true)}>
              <Plus />
              Tambah Jadwal Member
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
                  <TableHead>Nama Member</TableHead>
                  <TableHead>Lapangan</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Jam</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(res?.data ?? []).map((mj) => (
                  <TableRow key={mj.id}>
                    <TableCell className="font-mono text-xs font-bold text-[#d97706]">
                      {mj.kode_member}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {mj.nama_user}
                    </TableCell>
                    <TableCell className="text-xs">{mj.nama_lapangan}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {formatTanggalPendek(mj.tanggal_booking)}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold">
                      {mj.jam_display}
                    </TableCell>
                    <TableCell>
                      <AdminStatusBadge status={mj.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <AdminPagination meta={res?.meta} page={page} onPageChange={setPage} />

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Jadwal Sesi Member</DialogTitle>
            <DialogDescription className="text-xs">
              Wajib berada dalam masa aktif paket & belum ada jadwal pada minggu
              tersebut.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Member Aktif</Label>
              <select
                required
                value={memberId}
                onChange={(e) => {
                  setMemberId(e.target.value);
                  setWaktuId('');
                }}
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
              >
                <option value="">Pilih Member Aktif...</option>
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.kode_member} — {m.user?.nama} ({m.lapangan?.nama_lapangan})
                  </option>
                ))}
              </select>
            </div>

            {selectedMember && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                Masa aktif: {formatTanggalPendek(selectedMember.tanggal_mulai)}{' '}
                – {formatTanggalPendek(selectedMember.tanggal_berakhir)}
              </p>
            )}

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Tanggal Main</Label>
              <DatePicker
                tone="vip"
                value={tanggalBooking}
                min={selectedMember?.tanggal_mulai ?? undefined}
                max={selectedMember?.tanggal_berakhir ?? undefined}
                placeholder="Pilih tanggal main..."
                onChange={setTanggalBooking}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Slot Waktu</Label>
              <select
                required
                value={waktuId}
                onChange={(e) => setWaktuId(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
              >
                <option value="">Pilih Jam...</option>
                {waktuOptions.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.jam_mulai} - {w.jam_selesai}
                  </option>
                ))}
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
              <Button type="submit" variant="vip" loading={saving}>
                Simpan Jadwal
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
