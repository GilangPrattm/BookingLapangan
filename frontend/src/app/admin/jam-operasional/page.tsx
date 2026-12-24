'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Save } from 'lucide-react';
import { toast } from 'sonner';
import { AdminPageHeader } from '@/components/admin/AdminShared';
import { Button } from '@/components/ui/button';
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
import type { JamOperasionalItem } from '@/types/admin';

export default function AdminJamOperasionalPage() {
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<
    Record<string, { jam_buka: string; jam_tutup: string }>
  >({});
  const [saving, setSaving] = useState(false);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['admin', 'jam-operasional'],
    queryFn: async () => {
      const res = await api.get<JamOperasionalItem[]>('/admin/jam-operasional');
      return res.data;
    },
  });

  const handleChange = (
    hari: string,
    field: 'jam_buka' | 'jam_tutup',
    value: string
  ) => {
    const existing = items.find((i) => i.hari === hari);
    setDrafts((prev) => ({
      ...prev,
      [hari]: {
        jam_buka: prev[hari]?.jam_buka ?? existing?.jam_buka ?? '07:00',
        jam_tutup: prev[hari]?.jam_tutup ?? existing?.jam_tutup ?? '23:00',
        [field]: value,
      },
    }));
  };

  const handleSave = async () => {
    const payload = items.map((item) => ({
      hari: item.hari,
      jam_buka: drafts[item.hari]?.jam_buka ?? item.jam_buka,
      jam_tutup: drafts[item.hari]?.jam_tutup ?? item.jam_tutup,
    }));

    setSaving(true);
    try {
      await api.put('/admin/jam-operasional', { items: payload });
      setDrafts({});
      await queryClient.invalidateQueries({
        queryKey: ['admin', 'jam-operasional'],
      });
      toast.success(
        'Jam operasional berhasil disimpan! Jalankan Sinkronisasi Jadwal bila ingin menerapkan ke slot baru.'
      );
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Gagal menyimpan jam operasional.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Pengaturan Jam Operasional"
        description="Atur jam buka dan jam tutup arena dari Senin hingga Minggu."
        actions={
          <Button
            onClick={handleSave}
            loading={saving}
            loadingText="Menyimpan..."
            disabled={items.length === 0}
          >
            <Save />
            Simpan Jam Operasional
          </Button>
        }
      />

      {isLoading ? (
        <Skeleton className="h-80 rounded-3xl" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Hari</TableHead>
                <TableHead>Jam Buka</TableHead>
                <TableHead>Jam Tutup</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const jamBuka = drafts[item.hari]?.jam_buka ?? item.jam_buka;
                const jamTutup = drafts[item.hari]?.jam_tutup ?? item.jam_tutup;
                return (
                  <TableRow key={item.id}>
                    <TableCell className="font-heading text-sm font-bold text-slate-900">
                      <span className="inline-flex items-center gap-2">
                        <Clock className="h-4 w-4 text-[#0b63d6]" />
                        {item.hari}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="time"
                        value={jamBuka}
                        onChange={(e) =>
                          handleChange(item.hari, 'jam_buka', e.target.value)
                        }
                        className="w-36 font-mono text-xs"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="time"
                        value={jamTutup}
                        onChange={(e) =>
                          handleChange(item.hari, 'jam_tutup', e.target.value)
                        }
                        className="w-36 font-mono text-xs"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
