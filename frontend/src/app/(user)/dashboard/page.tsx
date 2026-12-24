'use client';

import Link from 'next/link';
import { useEffect, useState, type ChangeEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useForm, useWatch } from 'react-hook-form';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from 'cn';
import {
  ArrowRight,
  CalendarCheck,
  Camera,
  Clock,
  Crown,
  Edit3,
  History,
  ShoppingBag,
  Sparkles,
  Trophy,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { PublicShell } from '@/components/layout/PublicShell';
import {
  MotionReveal,
  MotionStaggerGrid,
  MotionStaggerItem,
} from '@/components/motion/MotionPrimitives';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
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
import { ApiError, api } from '@/lib/api';
import { AUTH_QUERY_KEY, useCurrentUser } from '@/lib/auth-hooks';
import { formatRupiah, formatTanggalIndo, getInitials } from '@/lib/format';
import { PEKERJAAN_OPTIONS } from '@/lib/validators/auth';
import {
  type UpdateProfileFormValues,
  updateProfileSchema,
} from '@/lib/validators/user';
import type { User, UserDashboardResponse } from '@/types/api';

function DashboardContent() {
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  const [editOpen, setEditOpen] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['me', 'dashboard'],
    queryFn: async () => {
      const res = await api.get<UserDashboardResponse>('/me/dashboard');
      return res.data;
    },
    enabled: Boolean(user),
  });

  const {
    register,
    handleSubmit,
    reset,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      nama: user?.nama ?? '',
      username: user?.username ?? '',
      no_hp: user?.no_hp ?? '',
      pekerjaan: user?.pekerjaan ?? 'Karyawan Swasta',
      pekerjaan_lain: user?.pekerjaan_lain ?? '',
    },
  });

  const watchedPekerjaan = useWatch({ control, name: 'pekerjaan' });

  useEffect(() => {
    if (user && editOpen) {
      reset({
        nama: user.nama,
        username: user.username,
        no_hp: user.no_hp ?? '',
        pekerjaan: user.pekerjaan ?? 'Karyawan Swasta',
        pekerjaan_lain: user.pekerjaan_lain ?? '',
      });
    }
  }, [editOpen, reset, user]);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Foto harus berformat JPG, PNG, atau WEBP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ukuran foto maksimal 2MB.');
      return;
    }

    const preview = URL.createObjectURL(file);
    setPhotoPreview(preview);

    const fd = new FormData();
    fd.append('foto_profil', file);
    setPhotoUploading(true);
    try {
      const res = await api.post<User>('/me/profile/photo', fd);
      queryClient.setQueryData(AUTH_QUERY_KEY, res.data);
      toast.success('Foto profil berhasil diperbarui!');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal upload foto.');
    } finally {
      setPhotoUploading(false);
    }
  };

  const onSaveProfile = async (values: UpdateProfileFormValues) => {
    try {
      const res = await api.put<User>('/me/profile', values);
      queryClient.setQueryData(AUTH_QUERY_KEY, res.data);
      toast.success('Profil berhasil diperbarui.');
      setEditOpen(false);
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        (
          Object.keys(err.errors) as Array<keyof UpdateProfileFormValues>
        ).forEach((field) => {
          const msg = err.errors?.[field]?.[0];
          if (msg) setError(field, { type: 'server', message: msg });
        });
      }
      toast.error(err instanceof ApiError ? err.message : 'Gagal menyimpan profil.');
    }
  };

  const activePhotoUrl = photoPreview ?? user?.foto_profil ?? null;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Welcome Card */}
      <MotionReveal>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b63d6] via-[#094ea8] to-[#07377d] p-6 text-white shadow-lg sm:p-8">
          <div className="sf-court-grid pointer-events-none absolute inset-0 opacity-60" />
          <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <Avatar
                size="lg"
                className="h-16 w-16 ring-4 ring-white/25 sm:h-20 sm:w-20"
              >
                {activePhotoUrl && (
                  <AvatarImage src={activePhotoUrl} alt={user?.nama ?? ''} />
                )}
                <AvatarFallback className="bg-white text-lg font-extrabold text-[#0b63d6]">
                  {getInitials(user?.nama)}
                </AvatarFallback>
              </Avatar>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-heading text-2xl font-extrabold sm:text-3xl">
                    Halo, {user?.nama}!
                  </h1>
                  {data?.is_member_active && (
                    <Badge className="bg-gradient-to-r from-[#facc15] to-[#f59e0b] font-bold text-slate-950">
                      <Crown className="mr-1 h-3 w-3" />
                      VIP MEMBER
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-blue-100/90 sm:text-sm">
                  @{user?.username} · {user?.email}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditOpen(true)}
                className="border-white/30 bg-white/12 text-white hover:bg-white hover:text-[#094ea8]"
              >
                <Edit3 />
                Edit Profil
              </Button>
              <Button variant="vip" size="sm" render={<Link href="/lapangan" />}>
                <CalendarCheck />
                Pesan Lapangan
              </Button>
            </div>
          </div>
        </div>
      </MotionReveal>

      {/* Banner VIP Gold jika Member Aktif */}
      {data?.is_member_active && data.active_member && (
        <MotionReveal delay={0.05}>
          <div className="flex flex-col justify-between gap-4 rounded-3xl border-2 border-amber-300 bg-gradient-to-r from-amber-50 via-yellow-50/80 to-white p-5 shadow-sm sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#facc15] to-[#d97706] text-slate-950 shadow-sm">
                <Crown className="h-6 w-6" />
              </span>
              <div>
                <p className="font-heading text-base font-extrabold text-slate-900">
                  Member VIP Aktif ({data.active_member.kode_member})
                </p>
                <p className="text-xs text-slate-600">
                  {data.active_member.nama_lapangan} · Berlaku hingga{' '}
                  <strong>
                    {formatTanggalIndo(data.active_member.tanggal_berakhir)}
                  </strong>
                </p>
              </div>
            </div>
            <Button variant="vip" size="sm" render={<Link href="/riwayat" />}>
              Lihat Kartu & Jadwal VIP
              <ArrowRight />
            </Button>
          </div>
        </MotionReveal>
      )}

      {/* 4 KPI Cards */}
      {isLoading || !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-28 rounded-3xl" />
          ))}
        </div>
      ) : (
        <>
          <MotionStaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'Total Order',
                value: String(data.stats.total_order),
                icon: ShoppingBag,
                color: 'bg-[#e7f0ff] text-[#0b63d6]',
              },
              {
                label: 'Jadwal Mendatang',
                value: String(data.stats.jadwal_aktif),
                icon: CalendarCheck,
                color: 'bg-emerald-50 text-emerald-600',
              },
              {
                label: 'Total Jam Main',
                value: `${data.stats.total_durasi_jam} Jam`,
                icon: Clock,
                color: 'bg-amber-50 text-[#d97706]',
              },
              {
                label: 'Total Transaksi',
                value: formatRupiah(data.stats.total_pengeluaran),
                icon: Wallet,
                color: 'bg-sky-50 text-sky-700',
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <MotionStaggerItem key={kpi.label}>
                  <div className="sf-card-interactive flex items-center justify-between rounded-3xl border border-slate-200/80 bg-white p-5">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        {kpi.label}
                      </p>
                      <p className="mt-1.5 font-heading text-2xl font-extrabold text-slate-900">
                        {kpi.value}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'flex h-12 w-12 items-center justify-center rounded-2xl',
                        kpi.color
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>
                </MotionStaggerItem>
              );
            })}
          </MotionStaggerGrid>

          {/* Chart Aktivitas + Jadwal Berikutnya & Lapangan Favorit */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Recharts Activity Chart */}
            <MotionReveal className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-heading text-base font-bold text-slate-900">
                    Aktivitas Bermain Tahun Ini
                  </h2>
                  <p className="text-xs text-slate-500">
                    Jumlah pemesanan Anda per bulan
                  </p>
                </div>
                <Badge variant="secondary">Bulanan</Badge>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.activity_chart}>
                    <defs>
                      <linearGradient id="sfBlueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0b63d6" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#0b63d6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="bulan"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <Tooltip
                      formatter={(val) => [`${String(val ?? 0)} Booking`, 'Total']}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      stroke="#0b63d6"
                      strokeWidth={2.5}
                      fill="url(#sfBlueFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </MotionReveal>

            {/* Jadwal Berikutnya & Lapangan Favorit */}
            <div className="space-y-6 lg:col-span-5">
              <MotionReveal className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-base font-bold text-slate-900">
                    Jadwal Main Berikutnya
                  </h2>
                  <Link
                    href="/riwayat"
                    className="text-xs font-semibold text-[#0b63d6] hover:underline"
                  >
                    Semua Riwayat
                  </Link>
                </div>

                {data.next_booking ? (
                  <div className="mt-4 rounded-2xl border border-[#0b63d6]/25 bg-[#e7f0ff]/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#094ea8]">
                        {data.next_booking.kode_booking}
                      </span>
                      <Badge className="bg-[#0b63d6] text-[10px]">
                        {data.next_booking.status}
                      </Badge>
                    </div>
                    <p className="mt-2 font-heading text-base font-bold text-slate-900">
                      {data.next_booking.nama_lapangan}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {formatTanggalIndo(data.next_booking.tanggal, true)} ·{' '}
                      <strong className="font-mono">
                        {data.next_booking.jam_mulai} -{' '}
                        {data.next_booking.jam_selesai}
                      </strong>
                    </p>
                    <Button
                      size="sm"
                      className="mt-3 w-full"
                      render={<Link href="/riwayat" />}
                    >
                      <History />
                      Lihat Tiket QR & Kelola
                    </Button>
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-500">
                    Belum ada jadwal booking terdekat.{' '}
                    <Link
                      href="/lapangan"
                      className="font-bold text-[#0b63d6] hover:underline"
                    >
                      Pesan sekarang!
                    </Link>
                  </div>
                )}
              </MotionReveal>

              <MotionReveal
                delay={0.08}
                className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs"
              >
                <h2 className="flex items-center gap-2 font-heading text-base font-bold text-slate-900">
                  <Trophy className="h-4 w-4 text-[#facc15]" />
                  Lapangan Favorit Anda
                </h2>

                {data.favorite_fields.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    Statistik lapangan favorit akan muncul setelah Anda mulai
                    booking.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {data.favorite_fields.map((field) => (
                      <div
                        key={field.lapangan_id}
                        className="flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-900">
                            {field.nama_lapangan}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {field.tipe}
                          </p>
                        </div>
                        <Badge variant="secondary">
                          {field.total_booking}x main
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </MotionReveal>
            </div>
          </div>
        </>
      )}

      {/* Modal Edit Profil + Upload Foto */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="rounded-3xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-lg font-bold">
              <Sparkles className="h-4 w-4 text-[#0b63d6]" />
              Edit Profil Pengguna
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Email akun bersifat tetap demi keamanan dan tidak dapat diubah di
              halaman profil.
            </DialogDescription>
          </DialogHeader>

          {/* Upload Foto Profil */}
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <Avatar size="lg" className="h-14 w-14">
              {activePhotoUrl && (
                <AvatarImage src={activePhotoUrl} alt={user?.nama ?? ''} />
              )}
              <AvatarFallback className="bg-[#0b63d6] font-bold text-white">
                {getInitials(user?.nama)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <p className="text-xs font-semibold text-slate-800">
                Foto Profil
              </p>
              <p className="text-[11px] text-slate-500">
                JPG, PNG, WEBP maksimal 2MB
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-[#0b63d6] shadow-2xs ring-1 ring-slate-200 transition hover:bg-[#e7f0ff]">
              <Camera className="h-3.5 w-3.5" />
              {photoUploading ? 'Mengunggah...' : 'Ganti Foto'}
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                onChange={handlePhotoUpload}
                disabled={photoUploading}
                className="sr-only"
              />
            </label>
          </div>

          <form
            onSubmit={handleSubmit(onSaveProfile)}
            className="space-y-3.5"
            noValidate
          >
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">
                Email (Read-Only)
              </Label>
              <Input
                value={user?.email ?? ''}
                readOnly
                disabled
                className="h-10 rounded-xl bg-slate-100 text-slate-500"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">
                Nama Lengkap
              </Label>
              <Input className="h-10 rounded-xl" {...register('nama')} />
              {errors.nama && (
                <p className="text-xs text-red-600">{errors.nama.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">
                  Username
                </Label>
                <Input className="h-10 rounded-xl" {...register('username')} />
                {errors.username && (
                  <p className="text-xs text-red-600">
                    {errors.username.message}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">
                  No. WhatsApp / HP
                </Label>
                <Input className="h-10 rounded-xl" {...register('no_hp')} />
                {errors.no_hp && (
                  <p className="text-xs text-red-600">{errors.no_hp.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">
                Pekerjaan
              </Label>
              <select
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
                {...register('pekerjaan')}
              >
                {PEKERJAAN_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {watchedPekerjaan === 'Lainnya' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-1"
              >
                <Label className="text-xs font-semibold text-slate-700">
                  Detail Pekerjaan
                </Label>
                <Input
                  className="h-10 rounded-xl"
                  {...register('pekerjaan_lain')}
                />
                {errors.pekerjaan_lain && (
                  <p className="text-xs text-red-600">
                    {errors.pekerjaan_lain.message}
                  </p>
                )}
              </motion.div>
            )}

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                loading={isSubmitting}
                loadingText="Menyimpan..."
              >
                Simpan Perubahan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <PublicShell>
      <RequireAuth>
        <DashboardContent />
      </RequireAuth>
    </PublicShell>
  );
}
