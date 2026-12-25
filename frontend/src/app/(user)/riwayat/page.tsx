'use client';

import Link from 'next/link';
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { QRCodeSVG } from 'qrcode.react';
import { cn } from 'cn';
import {
  CalendarClock,
  Crown,
  ExternalLink,
  Eye,
  History,
  QrCode,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { PublicShell } from '@/components/layout/PublicShell';
import { MotionReveal } from '@/components/motion/MotionPrimitives';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ApiError, api } from '@/lib/api';
import { formatRupiah, formatTanggalIndo, formatTanggalPendek } from '@/lib/format';
import {
  BANK_EWALLET_OPTIONS,
  type CancelRefundFormValues,
  cancelRefundSchema,
} from '@/lib/validators/user';
import type {
  CourtSlotsResponse,
  MemberDetailResponse,
  MemberHistorySummary,
  RegularBookingDetailResponse,
  RegularBookingSessionItem,
} from '@/types/api';

function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  const color =
    s === 'disetujui' || s === 'aktif' || s === 'lunas' || s === 'approved' || s === 'valid'
      ? 'bg-emerald-100 text-emerald-800'
      : s === 'menunggu' || s === 'pending' || s === 'menunggu_verifikasi' || s === 'belum_lunas' || s === 'dp_bayar'
        ? 'bg-amber-100 text-amber-800'
        : s === 'selesai'
          ? 'bg-[#e7f0ff] text-[#094ea8]'
          : 'bg-red-100 text-red-700';

  return (
    <Badge className={cn('text-[10px] font-bold uppercase', color)}>
      {status.replaceAll('_', ' ')}
    </Badge>
  );
}

function RiwayatContent() {
  const queryClient = useQueryClient();

  const [detailBookingId, setDetailBookingId] = useState<number | null>(null);
  const [detailMemberId, setDetailMemberId] = useState<number | null>(null);

  const [rescheduleTarget, setRescheduleTarget] = useState<{
    kind: 'reguler' | 'member';
    sessionId: number;
    lapanganId: number;
    namaLapangan: string;
    currentDate: string;
    currentJam: string;
    minDate?: string;
    maxDate?: string;
  } | null>(null);
  const [newDate, setNewDate] = useState('');
  const [selectedSlotWaktuId, setSelectedSlotWaktuId] = useState<number | null>(
    null
  );
  const [rescheduling, setRescheduling] = useState(false);

  const [cancelTarget, setCancelTarget] =
    useState<RegularBookingSessionItem | null>(null);

  const { data: regularSessions = [], isLoading: loadingRegular } = useQuery({
    queryKey: ['me', 'bookings'],
    queryFn: async () => {
      const res = await api.get<RegularBookingSessionItem[]>('/me/bookings');
      return res.data;
    },
  });

  const { data: members = [], isLoading: loadingMembers } = useQuery({
    queryKey: ['me', 'members'],
    queryFn: async () => {
      const res = await api.get<MemberHistorySummary[]>('/me/members');
      return res.data;
    },
  });

  const { data: bookingDetail, isLoading: loadingBookingDetail } = useQuery({
    queryKey: ['me', 'bookings', detailBookingId],
    queryFn: async () => {
      const res = await api.get<RegularBookingDetailResponse>(
        `/me/bookings/${detailBookingId}`
      );
      return res.data;
    },
    enabled: detailBookingId !== null,
  });

  const { data: memberDetail, isLoading: loadingMemberDetail } = useQuery({
    queryKey: ['me', 'members', detailMemberId],
    queryFn: async () => {
      const res = await api.get<MemberDetailResponse>(
        `/me/members/${detailMemberId}`
      );
      return res.data;
    },
    enabled: detailMemberId !== null,
  });

  const { data: rescheduleSlots, isLoading: loadingRescheduleSlots } = useQuery({
    queryKey: [
      'reschedule',
      'slots',
      rescheduleTarget?.lapanganId,
      newDate,
      rescheduleTarget?.kind,
    ],
    queryFn: async () => {
      const res = await api.get<CourtSlotsResponse>(
        `/lapangan/${rescheduleTarget?.lapanganId}/slots?tanggal=${encodeURIComponent(newDate)}&mode=${rescheduleTarget?.kind}`
      );
      return res.data;
    },
    enabled: Boolean(rescheduleTarget && newDate),
  });

  const cancelForm = useForm<CancelRefundFormValues>({
    resolver: zodResolver(cancelRefundSchema),
    defaultValues: {
      bank_ewallet: 'BCA',
      nomor_rekening: '',
      atas_nama: '',
    },
  });

  const openRescheduleRegular = (s: RegularBookingSessionItem) => {
    setNewDate(s.tanggal);
    setSelectedSlotWaktuId(null);
    setRescheduleTarget({
      kind: 'reguler',
      sessionId: s.detail_booking_id,
      lapanganId: s.lapangan_id,
      namaLapangan: s.nama_lapangan ?? 'Lapangan',
      currentDate: s.tanggal,
      currentJam: s.jam_display,
    });
  };

  const openRescheduleMember = (
    member: MemberDetailResponse,
    mj: MemberDetailResponse['jadwal_list'][number]
  ) => {
    setDetailMemberId(null);
    setNewDate(mj.tanggal);
    setSelectedSlotWaktuId(null);
    setRescheduleTarget({
      kind: 'member',
      sessionId: mj.member_jadwal_id,
      lapanganId: member.lapangan_id,
      namaLapangan: member.nama_lapangan ?? 'Lapangan',
      currentDate: mj.tanggal,
      currentJam: mj.jam_display,
      minDate: member.tanggal_mulai ?? undefined,
      maxDate: member.tanggal_berakhir ?? undefined,
    });
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget || !newDate || !selectedSlotWaktuId) {
      toast.error('Pilih tanggal dan jam baru terlebih dahulu.');
      return;
    }

    setRescheduling(true);
    try {
      const url =
        rescheduleTarget.kind === 'reguler'
          ? `/me/bookings/sessions/${rescheduleTarget.sessionId}/reschedule`
          : `/me/members/sessions/${rescheduleTarget.sessionId}/reschedule`;

      await api.post(url, {
        tanggal_baru: newDate,
        jadwal_waktu_id: selectedSlotWaktuId,
      });

      toast.success('Jadwal berhasil diubah!');
      setRescheduleTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['me', 'bookings'] });
      await queryClient.invalidateQueries({ queryKey: ['me', 'members'] });
      await queryClient.invalidateQueries({ queryKey: ['me', 'dashboard'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal mengubah jadwal.'
      );
    } finally {
      setRescheduling(false);
    }
  };

  const onSubmitCancelRefund = async (values: CancelRefundFormValues) => {
    if (!cancelTarget) return;
    try {
      const res = await api.post<{ jumlah_refund: number }>(
        `/me/bookings/sessions/${cancelTarget.detail_booking_id}/cancel-request`,
        values
      );
      toast.success(
        `Pengajuan refund (${formatRupiah(res.data.jumlah_refund)}) berhasil dikirim!`
      );
      setCancelTarget(null);
      cancelForm.reset();
      await queryClient.invalidateQueries({ queryKey: ['me', 'bookings'] });
      await queryClient.invalidateQueries({ queryKey: ['me', 'dashboard'] });
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Gagal mengajukan pembatalan.'
      );
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <MotionReveal>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge className="mb-2 bg-[#e7f0ff] text-[#094ea8]">
              <History className="mr-1 h-3 w-3" />
              Tiket & Jadwal Anda
            </Badge>
            <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Riwayat Booking & Membership
            </h1>
          </div>
          <Button render={<Link href="/lapangan" />}>+ Pesan Lagi</Button>
        </div>
      </MotionReveal>

      <Tabs defaultValue="reguler" className="w-full space-y-5">
        <TabsList className="h-11 rounded-2xl bg-white p-1 shadow-xs ring-1 ring-slate-200/80">
          <TabsTrigger
            value="reguler"
            className="cursor-pointer rounded-xl px-4 text-xs font-bold data-active:bg-[#0b63d6] data-active:text-white"
          >
            Booking Reguler ({regularSessions.length})
          </TabsTrigger>
          <TabsTrigger
            value="member"
            className="cursor-pointer rounded-xl px-4 text-xs font-bold data-active:bg-gradient-to-r data-active:from-[#facc15] data-active:to-[#f59e0b] data-active:text-slate-950"
          >
            <Crown className="h-3.5 w-3.5" />
            Membership VIP ({members.length})
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Booking Reguler */}
        <TabsContent value="reguler" className="space-y-4">
          {loadingRegular ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-28 rounded-3xl" />
              ))}
            </div>
          ) : regularSessions.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              Belum ada riwayat booking reguler.
            </div>
          ) : (
            <div className="space-y-3">
              {regularSessions.map((item) => (
                <motion.div
                  key={item.detail_booking_id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="sf-card-interactive flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#0b63d6]">
                        {item.kode_booking}
                      </span>
                      <StatusBadge status={item.status_booking} />
                      <StatusBadge status={item.payment_status} />
                      {item.status_sesi === 'dibatalkan' && (
                        <Badge className="bg-red-100 text-[10px] font-bold text-red-700">
                          SESI DIBATALKAN
                        </Badge>
                      )}
                      {item.status_pembatalan && (
                        <Badge variant="secondary" className="text-[10px]">
                          Refund: {item.status_pembatalan}
                        </Badge>
                      )}
                    </div>

                    <h3 className="font-heading text-base font-bold text-slate-900">
                      {item.nama_lapangan}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {formatTanggalIndo(item.tanggal, true)} ·{' '}
                      <strong className="font-mono text-slate-800">
                        {item.jam_display}
                      </strong>{' '}
                      · {formatRupiah(item.harga_sesi)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDetailBookingId(item.booking_id)}
                    >
                      <QrCode />
                      Detail & QR
                    </Button>

                    {item.can_reschedule && (
                      <Button
                        size="sm"
                        className="bg-[#ff6b00] text-white hover:bg-[#e86200]"
                        onClick={() => openRescheduleRegular(item)}
                      >
                        <CalendarClock />
                        Ubah Jadwal
                      </Button>
                    )}

                    {item.can_cancel && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setCancelTarget(item)}
                      >
                        <RotateCcw />
                        Ajukan Refund
                      </Button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Membership */}
        <TabsContent value="member" className="space-y-4">
          {loadingMembers ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-32 rounded-3xl" />
              ))}
            </div>
          ) : members.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-amber-300 bg-amber-50/40 p-10 text-center">
              <Crown className="mx-auto h-8 w-8 text-[#d97706]" />
              <p className="mt-2 text-sm text-slate-600">
                Anda belum memiliki paket Membership VIP.
              </p>
              <Button
                variant="vip"
                size="sm"
                className="mt-4"
                render={<Link href="/member" />}
              >
                Daftar Member VIP
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {members.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    'sf-card-interactive flex flex-col justify-between gap-4 rounded-3xl border p-5 sm:flex-row sm:items-center',
                    m.status === 'aktif'
                      ? 'border-amber-300 bg-gradient-to-r from-amber-50/80 to-white'
                      : 'border-slate-200/80 bg-white'
                  )}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#d97706]">
                        {m.kode_member}
                      </span>
                      <StatusBadge status={m.status} />
                      <Badge variant="secondary" className="text-[10px]">
                        Sisa Ubah Jadwal: {m.sisa_ubah}/3
                      </Badge>
                    </div>
                    <h3 className="font-heading text-base font-bold text-slate-900">
                      {m.nama_lapangan} ({m.durasi_bulan} Bulan · {m.total_sesi}{' '}
                      Sesi)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Periode: {formatTanggalPendek(m.tanggal_mulai)} –{' '}
                      {formatTanggalPendek(m.tanggal_berakhir)} · Total{' '}
                      <strong className="text-slate-900">
                        {formatRupiah(m.total_bayar)}
                      </strong>
                    </p>
                    {m.status === 'ditolak' && m.alasan_penolakan && (
                      <p className="text-xs font-medium text-red-600">
                        Alasan ditolak: {m.alasan_penolakan}
                      </p>
                    )}
                  </div>

                  <Button
                    variant={m.status === 'aktif' ? 'vip' : 'outline'}
                    size="sm"
                    onClick={() => setDetailMemberId(m.id)}
                  >
                    <Eye />
                    Detail & Jadwal Member
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Modal Detail Booking Reguler + QR Code Check-in + Bukti Refund */}
      <Dialog
        open={detailBookingId !== null}
        onOpenChange={(open) => {
          if (!open) setDetailBookingId(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold">
              Detail Booking {bookingDetail?.kode_booking ?? ''}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {bookingDetail?.nama_lapangan} ·{' '}
              {bookingDetail?.tanggal
                ? formatTanggalIndo(bookingDetail.tanggal, true)
                : ''}
            </DialogDescription>
          </DialogHeader>

          {loadingBookingDetail || !bookingDetail ? (
            <Skeleton className="h-48 rounded-2xl" />
          ) : (
            <div className="space-y-4">
              {bookingDetail.qr_payload && (
                <div className="flex flex-col items-center rounded-2xl border border-[#0b63d6]/25 bg-[#f8fbff] p-5 text-center">
                  <div className="rounded-2xl bg-white p-3 shadow-sm">
                    <QRCodeSVG
                      value={bookingDetail.qr_payload}
                      size={168}
                      fgColor="#094ea8"
                    />
                  </div>
                  <p className="mt-2 font-mono text-xs font-bold text-[#0b63d6]">
                    {bookingDetail.kode_booking}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Tunjukkan QR Code ini ke petugas resepsionis saat check-in.
                  </p>
                </div>
              )}

              <div className="space-y-2 rounded-2xl bg-slate-50 p-4 text-xs">
                <div className="flex justify-between">
                  <span>Total Tagihan</span>
                  <span className="font-bold">
                    {formatRupiah(bookingDetail.total_amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>DP Dibayarkan</span>
                  <span className="font-semibold text-emerald-700">
                    {formatRupiah(bookingDetail.dp_amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Sisa Pelunasan</span>
                  <span className="font-bold text-[#0b63d6]">
                    {formatRupiah(bookingDetail.remaining_amount)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800">Rincian Sesi</p>
                {bookingDetail.slots.map((s) => (
                  <div
                    key={s.detail_booking_id}
                    className="rounded-xl border border-slate-200 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold">
                        {s.jam_display}
                      </span>
                      <StatusBadge status={s.status} />
                    </div>
                    {s.refund && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2 text-[11px]">
                        <span>
                          Refund {formatRupiah(s.refund.jumlah_refund)} ·{' '}
                          <strong>{s.refund.status}</strong>
                        </span>
                        {s.refund.bukti_refund_url && (
                          <a
                            href={s.refund.bukti_refund_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#0b63d6] hover:underline"
                          >
                            Lihat Bukti Refund
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Detail Membership + QR VIP + Ubah Jadwal Member */}
      <Dialog
        open={detailMemberId !== null}
        onOpenChange={(open) => {
          if (!open) setDetailMemberId(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold">
              <Crown className="h-5 w-5 text-[#d97706]" />
              Kartu Member {memberDetail?.kode_member ?? ''}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {memberDetail?.nama_lapangan} · Masa aktif:{' '}
              {formatTanggalPendek(memberDetail?.tanggal_mulai)} –{' '}
              {formatTanggalPendek(memberDetail?.tanggal_berakhir)}
            </DialogDescription>
          </DialogHeader>

          {loadingMemberDetail || !memberDetail ? (
            <Skeleton className="h-48 rounded-2xl" />
          ) : (
            <div className="space-y-4">
              {memberDetail.qr_payload && (
                <div className="flex flex-col items-center rounded-2xl border-2 border-amber-300 bg-amber-50/60 p-5 text-center">
                  <div className="rounded-2xl bg-white p-3 shadow-sm">
                    <QRCodeSVG
                      value={memberDetail.qr_payload}
                      size={168}
                      fgColor="#92400e"
                    />
                  </div>
                  <p className="mt-2 font-mono text-xs font-extrabold text-[#b45309]">
                    {memberDetail.kode_member} · VIP AKTIF
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">
                    Daftar Jadwal Member
                  </span>
                  <Badge className="bg-amber-100 text-[#b45309]">
                    Sisa Kuota Ubah: {memberDetail.sisa_ubah}/3
                  </Badge>
                </div>

                {memberDetail.jadwal_list.map((mj) => (
                  <div
                    key={mj.member_jadwal_id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {formatTanggalIndo(mj.tanggal, true)}
                      </p>
                      <p className="font-mono text-slate-600">{mj.jam_display}</p>
                    </div>
                    {memberDetail.status === 'aktif' &&
                    mj.status === 'aktif' &&
                    memberDetail.sisa_ubah > 0 ? (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => openRescheduleMember(memberDetail, mj)}
                      >
                        Ubah Jadwal
                      </Button>
                    ) : (
                      <StatusBadge status={mj.status} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Ubah Jadwal (Reguler & Member) */}
      <Dialog
        open={Boolean(rescheduleTarget)}
        onOpenChange={(open) => {
          if (!open) setRescheduleTarget(null);
        }}
      >
        <DialogContent className="rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold">
              Ubah Jadwal ({rescheduleTarget?.namaLapangan})
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Jadwal lama:{' '}
              <strong>
                {formatTanggalPendek(rescheduleTarget?.currentDate)} ·{' '}
                {rescheduleTarget?.currentJam}
              </strong>
              .{' '}
              {rescheduleTarget?.kind === 'member'
                ? 'Wajib berada di dalam masa aktif paket (tanpa refund).'
                : 'Maksimal 1x ubah jadwal & tanggal maksimal H+7.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Tanggal Baru</Label>
              <DatePicker
                value={newDate}
                min={rescheduleTarget?.minDate ?? rescheduleSlots?.min_date}
                max={rescheduleTarget?.maxDate ?? rescheduleSlots?.max_date ?? undefined}
                tone={rescheduleTarget?.kind === 'member' ? 'vip' : 'blue'}
                placeholder="Pilih tanggal baru..."
                onChange={(val) => {
                  setNewDate(val);
                  setSelectedSlotWaktuId(null);
                }}
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-semibold">
                Pilih Jam Baru Tersedia
              </Label>
              {loadingRescheduleSlots ? (
                <Skeleton className="h-24 rounded-2xl" />
              ) : (
                <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
                  {(rescheduleSlots?.slots ?? [])
                    .filter((s) => s.status === 'tersedia')
                    .map((slot) => {
                      const active =
                        selectedSlotWaktuId === slot.jadwal_waktu_id;
                      return (
                        <button
                          key={slot.jadwal_waktu_id}
                          type="button"
                          onClick={() =>
                            setSelectedSlotWaktuId(slot.jadwal_waktu_id)
                          }
                          className={cn(
                            'cursor-pointer rounded-xl border p-2.5 font-mono text-xs font-semibold transition',
                            active
                              ? 'border-[#0b63d6] bg-[#e7f0ff] text-[#094ea8] ring-2 ring-[#0b63d6]/30'
                              : 'border-slate-200 hover:border-[#0b63d6]/40'
                          )}
                        >
                          {slot.jam_display}
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRescheduleTarget(null)}
            >
              Batal
            </Button>
            <Button
              loading={rescheduling}
              loadingText="Memproses..."
              disabled={!selectedSlotWaktuId}
              onClick={handleConfirmReschedule}
            >
              Simpan Jadwal Baru
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Ajukan Pembatalan & Refund Per Sesi */}
      <Dialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
      >
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-bold">
              Pengajuan Batal & Refund Sesi
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600">
              Hanya sesi <strong>{cancelTarget?.jam_display}</strong> yang akan
              dibatalkan. Estimasi dana refund dihitung backend:{' '}
              <strong className="text-[#0b63d6]">
                {formatRupiah(cancelTarget?.refund_estimate ?? 0)}
              </strong>
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={cancelForm.handleSubmit(onSubmitCancelRefund)}
            className="space-y-3.5"
          >
            <div className="space-y-1">
              <Label className="text-xs font-semibold">
                Bank / E-Wallet Tujuan
              </Label>
              <select
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
                {...cancelForm.register('bank_ewallet')}
              >
                {BANK_EWALLET_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">
                Nomor Rekening / E-Wallet
              </Label>
              <Input
                placeholder="Contoh: 1234567890"
                {...cancelForm.register('nomor_rekening')}
              />
              {cancelForm.formState.errors.nomor_rekening && (
                <p className="text-xs text-red-600">
                  {cancelForm.formState.errors.nomor_rekening.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">
                Atas Nama Pemilik Rekening
              </Label>
              <Input
                placeholder="Nama sesuai rekening"
                {...cancelForm.register('atas_nama')}
              />
              {cancelForm.formState.errors.atas_nama && (
                <p className="text-xs text-red-600">
                  {cancelForm.formState.errors.atas_nama.message}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCancelTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="destructive"
                loading={cancelForm.formState.isSubmitting}
                loadingText="Mengirim..."
              >
                Ajukan Pembatalan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function RiwayatPage() {
  return (
    <PublicShell>
      <RequireAuth>
        <RiwayatContent />
      </RequireAuth>
    </PublicShell>
  );
}
