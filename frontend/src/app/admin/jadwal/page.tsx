'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { cn } from 'cn';
import { CalendarDays, Lock, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminPagination,
  AdminStatusBadge,
} from '@/components/admin/AdminShared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ApiError, api } from '@/lib/api';
import { formatTanggalPendek } from '@/lib/format';
import type {
  AdminJadwalHarianItem,
  AdminJadwalWaktuItem,
  AdminSlotMatrixItem,
  AdminSyncLogItem,
} from '@/types/admin';
import type { Lapangan } from '@/types/api';

interface SlotsMatrixResponse {
  jadwal_harian: AdminJadwalHarianItem | null;
  slots: AdminSlotMatrixItem[];
}

export default function AdminJadwalPage() {
  const queryClient = useQueryClient();

  const [lapanganId, setLapanganId] = useState<number | null>(null);
  const [tanggal, setTanggal] = useState<string>('');
  const [harianPage, setHarianPage] = useState(1);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);

  const { data: lapangans = [] } = useQuery({
    queryKey: ['admin', 'lapangan'],
    queryFn: async () => {
      const res = await api.get<Lapangan[]>('/admin/lapangan');
      return res.data;
    },
  });

  const { data: harianList, isLoading: loadingHarian } = useQuery({
    queryKey: ['admin', 'jadwal', 'harian', harianPage],
    queryFn: async () => {
      return api.get<AdminJadwalHarianItem[]>(
        `/admin/jadwal/harian?page=${harianPage}&per_page=15`
      );
    },
  });

  const activeCourtId = lapanganId ?? lapangans[0]?.id ?? null;
  const fallbackDate = harianList?.data?.[harianList.data.length - 1]?.tanggal ?? '';
  const activeDate = tanggal || fallbackDate;

  const { data: matrix, isLoading: loadingMatrix } = useQuery({
    queryKey: ['admin', 'jadwal', 'slots', activeCourtId, activeDate],
    queryFn: async () => {
      const res = await api.get<SlotsMatrixResponse>(
        `/admin/jadwal/slots?lapangan_id=${activeCourtId}&tanggal=${encodeURIComponent(activeDate)}`
      );
      return res.data;
    },
    enabled: Boolean(activeCourtId && activeDate),
  });

  const { data: waktuList = [] } = useQuery({
    queryKey: ['admin', 'jadwal', 'waktu'],
    queryFn: async () => {
      const res = await api.get<AdminJadwalWaktuItem[]>('/admin/jadwal/waktu');
      return res.data;
    },
  });

  const { data: syncLogs = [] } = useQuery({
    queryKey: ['admin', 'jadwal', 'sync-logs'],
    queryFn: async () => {
      const res = await api.get<AdminSyncLogItem[]>('/admin/jadwal/sync-logs');
      return res.data;
    },
  });

  const handleToggleSlot = async (slot: AdminSlotMatrixItem) => {
    const nextStatus = slot.status === 'tersedia' ? 'dibooking' : 'tersedia';
    setTogglingId(slot.id);
    try {
      await api.patch(`/admin/jadwal/slots/${slot.id}/status`, {
        status: nextStatus,
      });
      toast.success(`Slot ${slot.jam_display} diubah ke ${nextStatus}.`);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'jadwal', 'slots'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal mengubah status slot.'
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleRunSync = async () => {
    setSyncing(true);
    try {
      await api.post('/admin/jadwal/sync', { days: 150 });
      toast.success('Sinkronisasi 150 hari ke depan selesai tanpa duplikat.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'jadwal'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal sinkronisasi jadwal.'
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Jadwal & Sinkronisasi Lapangan"
        description="Kelola status ketersediaan slot harian, master jam, dan generator jadwal 150 hari."
        actions={
          <Button onClick={handleRunSync} loading={syncing} loadingText="Menyinkronkan...">
            <RefreshCw />
            Sinkronkan 150 Hari
          </Button>
        }
      />

      <Tabs defaultValue="matrix" className="space-y-5">
        <TabsList className="h-11 flex-wrap rounded-2xl bg-white p-1 shadow-xs ring-1 ring-slate-200/80">
          <TabsTrigger
            value="matrix"
            className="cursor-pointer rounded-xl px-4 text-xs font-bold data-active:bg-[#0b63d6] data-active:text-white"
          >
            Matrix Slot Harian
          </TabsTrigger>
          <TabsTrigger
            value="harian"
            className="cursor-pointer rounded-xl px-4 text-xs font-bold data-active:bg-[#0b63d6] data-active:text-white"
          >
            Daftar Harian
          </TabsTrigger>
          <TabsTrigger
            value="waktu"
            className="cursor-pointer rounded-xl px-4 text-xs font-bold data-active:bg-[#0b63d6] data-active:text-white"
          >
            Master Jam Waktu ({waktuList.length})
          </TabsTrigger>
          <TabsTrigger
            value="logs"
            className="cursor-pointer rounded-xl px-4 text-xs font-bold data-active:bg-[#0b63d6] data-active:text-white"
          >
            Riwayat Sync
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: Matrix Slot Toggle */}
        <TabsContent value="matrix" className="space-y-4">
          <div className="flex flex-wrap items-end gap-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">
                Lapangan
              </label>
              <select
                value={activeCourtId ?? ''}
                onChange={(e) => setLapanganId(Number(e.target.value))}
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm"
              >
                {lapangans.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nama_lapangan} ({l.tipe})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">
                Tanggal
              </label>
              <DatePicker
                value={activeDate}
                onChange={setTanggal}
                displayFormat="short"
                className="w-48"
                aria-label="Pilih tanggal matrix jadwal"
              />
            </div>

            {matrix?.jadwal_harian && (
              <Badge variant="secondary" className="h-10 px-4 text-xs">
                <CalendarDays className="mr-1.5 h-3.5 w-3.5" />
                {matrix.jadwal_harian.hari} · Status:{' '}
                {matrix.jadwal_harian.status_hari}
              </Badge>
            )}
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <p className="mb-4 text-xs text-slate-500">
              Klik slot untuk toggle status secara manual antara{' '}
              <strong>tersedia</strong> dan <strong>dibooking</strong>.
            </p>

            {loadingMatrix ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Skeleton key={i} className="h-20 rounded-2xl" />
                ))}
              </div>
            ) : !matrix?.slots?.length ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs text-slate-500">
                Belum ada slot untuk tanggal tersebut. Klik{' '}
                <strong>Sinkronkan 150 Hari</strong> di kanan atas.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {matrix.slots.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={togglingId === slot.id}
                    onClick={() => handleToggleSlot(slot)}
                    className={cn(
                      'flex cursor-pointer flex-col items-start justify-between rounded-2xl border p-3.5 text-left transition-all hover:-translate-y-0.5 active:scale-95',
                      slot.status === 'tersedia'
                        ? 'border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100/70'
                        : slot.status === 'hold'
                          ? 'border-amber-300 bg-amber-50'
                          : 'border-red-200 bg-red-50/80'
                    )}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {slot.jam_display}
                      </span>
                      {slot.status === 'hold' && (
                        <Lock className="h-3.5 w-3.5 text-amber-600" />
                      )}
                    </div>
                    <div className="mt-2 flex w-full items-center justify-between gap-1">
                      <AdminStatusBadge status={slot.status} />
                      <span className="truncate font-mono text-[10px] text-slate-500">
                        {slot.kode_booking || slot.kode_member || ''}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* TAB 2: Daftar Jadwal Harian */}
        <TabsContent value="harian" className="space-y-4">
          <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Hari</TableHead>
                  <TableHead>Lapangan</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingHarian ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-xs">
                      Memuat...
                    </TableCell>
                  </TableRow>
                ) : (
                  (harianList?.data ?? []).map((h) => (
                    <TableRow key={h.id}>
                      <TableCell className="font-mono text-xs">
                        {formatTanggalPendek(h.tanggal)}
                      </TableCell>
                      <TableCell className="text-xs font-medium">
                        {h.hari}
                      </TableCell>
                      <TableCell className="text-xs">{h.nama_lapangan}</TableCell>
                      <TableCell>
                        <AdminStatusBadge status={h.status_hari} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <AdminPagination
            meta={harianList?.meta}
            page={harianPage}
            onPageChange={setHarianPage}
          />
        </TabsContent>

        {/* TAB 3: Master Jam Waktu */}
        <TabsContent value="waktu">
          <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lapangan</TableHead>
                  <TableHead>Jam Mulai</TableHead>
                  <TableHead>Jam Selesai</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {waktuList.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell className="text-xs font-semibold">
                      {w.nama_lapangan}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {w.jam_mulai}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {w.jam_selesai}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* TAB 4: Riwayat Sinkronisasi */}
        <TabsContent value="logs">
          <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu Sinkron</TableHead>
                  <TableHead>Lapangan</TableHead>
                  <TableHead>Harian Baru</TableHead>
                  <TableHead>Pesan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {syncLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-mono text-xs">
                      {log.waktu_sinkron
                        ? new Date(log.waktu_sinkron).toLocaleString('id-ID')
                        : '-'}
                    </TableCell>
                    <TableCell className="text-xs">
                      {log.jumlah_lapangan}
                    </TableCell>
                    <TableCell className="text-xs font-semibold">
                      {log.jumlah_jadwal_harian}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {log.pesan}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
