'use client';

import { useState, type ChangeEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ExternalLink, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminPagination,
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
import { formatRupiah, formatTanggalPendek } from '@/lib/format';
import type { AdminPembatalanItem } from '@/types/admin';

export default function AdminPembatalanPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [approveTarget, setApproveTarget] =
    useState<AdminPembatalanItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminPembatalanItem | null>(
    null
  );
  const [refundFile, setRefundFile] = useState<File | null>(null);
  const [keterangan, setKeterangan] = useState('');
  const [processing, setProcessing] = useState(false);

  const { data: res, isLoading } = useQuery({
    queryKey: ['admin', 'pembatalan', page],
    queryFn: async () =>
      api.get<AdminPembatalanItem[]>(
        `/admin/pembatalan?page=${page}&per_page=15`
      ),
  });

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setRefundFile(picked);
  };

  const handleApprove = async () => {
    if (!approveTarget || !refundFile) {
      toast.error('Upload file bukti refund wajib diisi.');
      return;
    }

    const fd = new FormData();
    fd.append('bukti_refund', refundFile);
    if (keterangan.trim()) {
      fd.append('keterangan', keterangan.trim());
    }

    setProcessing(true);
    try {
      await api.post(`/admin/pembatalan/${approveTarget.id}/approve`, fd);
      toast.success('Pengajuan refund disetujui!');
      setApproveTarget(null);
      setRefundFile(null);
      setKeterangan('');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'pembatalan'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menyetujui refund.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget || keterangan.trim().length < 3) {
      toast.error('Alasan penolakan refund wajib diisi minimal 3 karakter.');
      return;
    }

    setProcessing(true);
    try {
      await api.post(`/admin/pembatalan/${rejectTarget.id}/reject`, {
        keterangan: keterangan.trim(),
      });
      toast.success('Pengajuan refund ditolak.');
      setRejectTarget(null);
      setKeterangan('');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'pembatalan'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menolak refund.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/admin/pembatalan/${id}`);
      toast.success('Record pengajuan dihapus.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'pembatalan'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus.');
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Pembatalan & Refund"
        description="Proses persetujuan refund (wajib upload bukti transfer) atau penolakan pengajuan pelanggan."
      />

      {isLoading ? (
        <Skeleton className="h-72 rounded-3xl" />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pengaju</TableHead>
                  <TableHead>Jadwal Sesi</TableHead>
                  <TableHead>Rekening Tujuan</TableHead>
                  <TableHead>Nominal Refund</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(res?.data ?? []).map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="text-xs font-semibold">
                      {item.nama_pengaju}
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-medium">{item.nama_lapangan}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {formatTanggalPendek(item.tanggal_main)} ·{' '}
                        {item.jam_main}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-bold">{item.bank_ewallet}</p>
                      <p className="font-mono text-[11px]">
                        {item.nomor_rekening} a.n {item.atas_nama}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs font-bold text-[#0b63d6]">
                      {formatRupiah(item.jumlah_refund)}
                    </TableCell>
                    <TableCell>
                      <AdminStatusBadge status={item.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {item.bukti_refund_url && (
                          <a
                            href={item.bukti_refund_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold text-[#0b63d6] hover:bg-[#e7f0ff]"
                          >
                            Bukti
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {item.status === 'pending' && (
                          <>
                            <Button
                              size="xs"
                              onClick={() => {
                                setRefundFile(null);
                                setKeterangan('');
                                setApproveTarget(item);
                              }}
                            >
                              <Check />
                              Approve
                            </Button>
                            <Button
                              variant="destructive"
                              size="xs"
                              onClick={() => {
                                setKeterangan('');
                                setRejectTarget(item);
                              }}
                            >
                              <X />
                              Reject
                            </Button>
                          </>
                        )}
                        <ConfirmDeleteButton
                          onConfirm={() => handleDelete(item.id)}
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

      {/* Modal Approve + Upload Bukti Refund */}
      <Dialog
        open={Boolean(approveTarget)}
        onOpenChange={(open) => {
          if (!open) setApproveTarget(null);
        }}
      >
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Setujui Pengajuan Refund</DialogTitle>
            <DialogDescription className="text-xs">
              Transfer <strong>{formatRupiah(approveTarget?.jumlah_refund)}</strong>{' '}
              ke {approveTarget?.bank_ewallet} {approveTarget?.nomor_rekening}{' '}
              a.n {approveTarget?.atas_nama}, lalu unggah buktinya.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#0b63d6]/30 bg-[#f8fbff] p-5 text-center">
              <Upload className="h-6 w-6 text-[#0b63d6]" />
              <span className="mt-1.5 text-xs font-semibold">
                {refundFile
                  ? refundFile.name
                  : 'Upload Bukti Transfer Refund (Wajib)'}
              </span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                onChange={handleFile}
                className="sr-only"
              />
            </label>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">
                Catatan Admin (Opsional)
              </Label>
              <Input
                placeholder="Sudah ditransfer via..."
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveTarget(null)}>
              Batal
            </Button>
            <Button
              loading={processing}
              loadingText="Menyimpan..."
              onClick={handleApprove}
            >
              Approve & Kirim Bukti
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Reject Refund */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tolak Pengajuan Refund</DialogTitle>
            <DialogDescription className="text-xs">
              Alasan penolakan wajib diisi agar tercatat di riwayat pengaju.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Alasan Penolakan</Label>
            <Textarea
              rows={3}
              placeholder="Contoh: Nomor rekening tujuan tidak sesuai..."
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              loading={processing}
              onClick={handleReject}
            >
              Tolak Pengajuan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
