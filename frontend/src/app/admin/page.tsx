'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from 'cn';
import {
  ArrowRight,
  CalendarCheck,
  CreditCard,
  Crown,
  RotateCcw,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import {
  AdminPageHeader,
  AdminStatusBadge,
} from '@/components/admin/AdminShared';
import {
  MotionReveal,
  MotionStaggerGrid,
  MotionStaggerItem,
} from '@/components/motion/MotionPrimitives';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api } from '@/lib/api';
import { formatRupiah, formatTanggalPendek } from '@/lib/format';
import type { AdminDashboardResponse } from '@/types/api';

const PIE_COLORS = ['#0b63d6', '#16a34a', '#d97706', '#ff6b00', '#dc2626', '#64748b'];

export default function AdminDashboardPage() {
  const [tahun, setTahun] = useState<string>('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'dashboard', tahun || 'current'],
    queryFn: async () => {
      const q = tahun ? `?tahun=${encodeURIComponent(tahun)}` : '';
      const res = await api.get<AdminDashboardResponse>(`/admin/dashboard${q}`);
      return res.data;
    },
  });

  const activeYear = data?.charts.tahun;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Dashboard Admin SportField"
        description="Pantau KPI operasional, verifikasi antrean, dan performa keuangan."
        actions={
          <div className="flex items-center gap-2">
            {activeYear && (
              <select
                value={tahun || String(activeYear)}
                onChange={(e) => setTahun(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
              >
                {[activeYear - 1, activeYear, activeYear + 1].map((yr) => (
                  <option key={yr} value={String(yr)}>
                    Tahun {yr}
                  </option>
                ))}
              </select>
            )}
            <Button size="sm" render={<Link href="/admin/booking" />}>
              + Booking Walk-In
            </Button>
          </div>
        }
      />

      {isLoading || !data ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-3xl" />
          ))}
        </div>
      ) : (
        <>
          {/* KPI Grid */}
          <MotionStaggerGrid className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: 'Booking Hari Ini',
                value: `${data.kpi.booking_hari_ini} Order`,
                sub: `${data.kpi.total_lapangan} Lapangan Aktif`,
                icon: CalendarCheck,
                cls: 'bg-[#e7f0ff] text-[#0b63d6]',
              },
              {
                label: 'Pengguna Terdaftar',
                value: String(data.kpi.total_user),
                sub: 'Pelanggan & Member',
                icon: Users,
                cls: 'bg-sky-50 text-sky-700',
              },
              {
                label: 'Member VIP Aktif',
                value: String(data.kpi.total_member_aktif),
                sub: 'Paket berlangganan aktif',
                icon: Crown,
                cls: 'bg-amber-100 text-[#d97706]',
                vip: true,
              },
              {
                label: 'Saldo Bulan Ini',
                value: formatRupiah(data.kpi.saldo_bulan_ini),
                sub: `Masuk ${formatRupiah(data.kpi.pemasukan_bulan_ini)}`,
                icon: Wallet,
                cls: 'bg-emerald-50 text-emerald-700',
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <MotionStaggerItem key={kpi.label}>
                  <div
                    className={cn(
                      'sf-card-interactive flex items-center justify-between rounded-3xl border bg-white p-5',
                      kpi.vip
                        ? 'border-amber-300 bg-gradient-to-br from-amber-50/70 to-white'
                        : 'border-slate-200/80'
                    )}
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-500">
                        {kpi.label}
                      </p>
                      <p className="mt-1 font-heading text-2xl font-extrabold text-slate-900">
                        {kpi.value}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {kpi.sub}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'flex h-12 w-12 items-center justify-center rounded-2xl',
                        kpi.cls
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>
                </MotionStaggerItem>
              );
            })}
          </MotionStaggerGrid>

          {/* Antrean Verifikasi Cepat */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              {
                label: 'Verifikasi Pembayaran',
                count: data.notifications.pending_pembayaran,
                href: '/admin/pembayaran',
                icon: CreditCard,
                color: 'border-[#0b63d6]/30 bg-[#e7f0ff]/60 text-[#094ea8]',
              },
              {
                label: 'Pengajuan Refund Pending',
                count: data.notifications.pending_pembatalan,
                href: '/admin/pembatalan',
                icon: RotateCcw,
                color: 'border-orange-200 bg-orange-50/70 text-orange-800',
              },
              {
                label: 'Pendaftaran Member Pending',
                count: data.notifications.pending_member,
                href: '/admin/member',
                icon: Crown,
                color: 'border-amber-300 bg-amber-50/70 text-[#b45309]',
              },
            ].map((notif) => {
              const Icon = notif.icon;
              return (
                <Link
                  key={notif.href}
                  href={notif.href}
                  className={cn(
                    'flex items-center justify-between rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-sm',
                    notif.color
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="h-5 w-5 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold">{notif.label}</p>
                      <p className="font-heading text-lg font-extrabold">
                        {notif.count} Antrean
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              );
            })}
          </div>

          {/* 3 Recharts Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Booking Bulanan BarChart */}
            <MotionReveal className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-8">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-heading text-base font-bold text-slate-900">
                    Statistik Booking Bulanan ({data.charts.tahun})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Jumlah seluruh order reguler, walk-in, dan member
                  </p>
                </div>
                <Trophy className="h-4 w-4 text-[#0b63d6]" />
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.booking_bulanan}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="bulan" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="total"
                      name="Booking"
                      fill="#0b63d6"
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </MotionReveal>

            {/* Pie Chart Status Booking */}
            <MotionReveal
              delay={0.08}
              className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-4"
            >
              <h2 className="font-heading text-base font-bold text-slate-900">
                Distribusi Status Booking
              </h2>
              <p className="mb-3 text-xs text-slate-500">
                Komposisi seluruh booking tahun {data.charts.tahun}
              </p>
              <div className="h-72 w-full">
                {data.charts.status_pie.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    Belum ada data booking tahun ini.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.charts.status_pie}
                        dataKey="total"
                        nameKey="status"
                        innerRadius={52}
                        outerRadius={84}
                        paddingAngle={3}
                      >
                        {data.charts.status_pie.map((entry, idx) => (
                          <Cell
                            key={entry.status}
                            fill={PIE_COLORS[idx % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </MotionReveal>
          </div>

          {/* Keuangan Bulanan AreaChart */}
          <MotionReveal className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="font-heading text-base font-bold text-slate-900">
              Pemasukan vs Pengeluaran Bulanan ({data.charts.tahun})
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Tersinkron otomatis dari pembayaran valid, membership, dan
              pengeluaran
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.charts.keuangan_bulanan}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="bulan" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val) => formatRupiah(Number(val ?? 0))}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="pemasukan"
                    name="Pemasukan"
                    stroke="#16a34a"
                    fill="#16a34a"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="pengeluaran"
                    name="Pengeluaran"
                    stroke="#dc2626"
                    fill="#dc2626"
                    fillOpacity={0.15}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </MotionReveal>

          {/* Booking Terbaru */}
          <MotionReveal className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-heading text-base font-bold text-slate-900">
                5 Booking Terbaru
              </h2>
              <Button
                variant="outline"
                size="xs"
                render={<Link href="/admin/booking" />}
              >
                Lihat Semua
              </Button>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kode</TableHead>
                    <TableHead>Pelanggan</TableHead>
                    <TableHead>Lapangan</TableHead>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recent_bookings.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-mono text-xs font-bold text-[#0b63d6]">
                        <Link
                          href={`/admin/booking/${b.id}`}
                          className="hover:underline"
                        >
                          {b.kode_booking}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs font-medium">
                        {b.nama_user}
                      </TableCell>
                      <TableCell className="text-xs">
                        {b.nama_lapangan}
                      </TableCell>
                      <TableCell className="text-xs">
                        {formatTanggalPendek(b.tanggal)}
                      </TableCell>
                      <TableCell className="text-xs font-semibold">
                        {formatRupiah(b.total_amount)}
                      </TableCell>
                      <TableCell>
                        <AdminStatusBadge status={b.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </MotionReveal>
        </>
      )}
    </div>
  );
}
