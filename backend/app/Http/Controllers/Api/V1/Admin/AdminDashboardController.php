<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Keuangan;
use App\Models\Lapangan;
use App\Models\Member;
use App\Models\PembatalanBooking;
use App\Models\Pembayaran;
use App\Models\User;
use App\Support\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminDashboardController extends Controller
{
    use ApiResponse;

    public function show(Request $request): JsonResponse
    {
        $year = (int) ($request->integer('tahun') ?: now()->year);
        $now = now();

        $totalLapangan = Lapangan::count();
        $totalUser = User::whereIn('role', ['user', 'member'])->count();
        $totalMemberAktif = Member::where('status', 'aktif')
            ->whereDate('tanggal_berakhir', '>=', $now->toDateString())
            ->count();

        $bookingHariIni = Booking::whereDate('tanggal', $now->toDateString())
            ->whereNotIn('status', ['hold', 'dibatalkan', 'ditolak'])
            ->count();

        $pemasukanBulanIni = (float) Keuangan::where('jenis', 'pemasukan')
            ->whereYear('tanggal', $now->year)
            ->whereMonth('tanggal', $now->month)
            ->sum('jumlah');

        $pengeluaranBulanIni = (float) Keuangan::where('jenis', 'pengeluaran')
            ->whereYear('tanggal', $now->year)
            ->whereMonth('tanggal', $now->month)
            ->sum('jumlah');

        // Notifikasi pending untuk badge sidebar admin
        $pendingPembayaran = Pembayaran::where('status_verifikasi', 'menunggu')->count();
        $pendingPembatalan = PembatalanBooking::where('status', 'pending')->count();
        $pendingMember = Member::where('status', 'pending')->count();

        // Grafik booking & keuangan bulanan (database-agnostic PHP grouping agar aman di MySQL & SQLite)
        $bookingRows = Booking::whereYear('tanggal', $year)
            ->where('status', '!=', 'hold')
            ->get(['tanggal', 'status']);

        $keuanganRows = Keuangan::whereYear('tanggal', $year)
            ->get(['tanggal', 'jenis', 'jumlah']);

        $monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        $monthlyBookings = array_fill(1, 12, 0);
        $monthlyIncome = array_fill(1, 12, 0.0);
        $monthlyExpense = array_fill(1, 12, 0.0);
        $statusPie = [];

        foreach ($bookingRows as $b) {
            $m = (int) Carbon::parse($b->tanggal)->month;
            $monthlyBookings[$m]++;
            $statusPie[$b->status] = ($statusPie[$b->status] ?? 0) + 1;
        }

        foreach ($keuanganRows as $k) {
            $m = (int) Carbon::parse($k->tanggal)->month;
            if ($k->jenis === 'pemasukan') {
                $monthlyIncome[$m] += (float) $k->jumlah;
            } else {
                $monthlyExpense[$m] += (float) $k->jumlah;
            }
        }

        $bookingChart = [];
        $keuanganChart = [];
        for ($i = 1; $i <= 12; $i++) {
            $bookingChart[] = [
                'bulan' => $monthLabels[$i - 1],
                'total' => $monthlyBookings[$i],
            ];
            $keuanganChart[] = [
                'bulan' => $monthLabels[$i - 1],
                'pemasukan' => round($monthlyIncome[$i], 2),
                'pengeluaran' => round($monthlyExpense[$i], 2),
                'saldo' => round($monthlyIncome[$i] - $monthlyExpense[$i], 2),
            ];
        }

        $statusPieData = collect($statusPie)->map(fn (int $count, string $status) => [
            'status' => $status,
            'total' => $count,
        ])->values()->all();

        $recentBookings = Booking::with(['user:id,nama,username', 'lapangan:id,nama_lapangan'])
            ->where('status', '!=', 'hold')
            ->latest('id')
            ->limit(5)
            ->get()
            ->map(fn (Booking $b) => [
                'id' => $b->id,
                'kode_booking' => $b->kode_booking,
                'nama_user' => $b->user?->nama ?? 'Walk-In',
                'nama_lapangan' => $b->lapangan?->nama_lapangan,
                'tanggal' => $b->tanggal?->toDateString(),
                'status' => $b->status,
                'payment_status' => $b->payment_status,
                'total_amount' => (float) $b->total_amount,
            ])->all();

        return $this->successResponse([
            'kpi' => [
                'total_lapangan' => $totalLapangan,
                'total_user' => $totalUser,
                'total_member_aktif' => $totalMemberAktif,
                'booking_hari_ini' => $bookingHariIni,
                'pemasukan_bulan_ini' => round($pemasukanBulanIni, 2),
                'pengeluaran_bulan_ini' => round($pengeluaranBulanIni, 2),
                'saldo_bulan_ini' => round($pemasukanBulanIni - $pengeluaranBulanIni, 2),
            ],
            'notifications' => [
                'pending_pembayaran' => $pendingPembayaran,
                'pending_pembatalan' => $pendingPembatalan,
                'pending_member' => $pendingMember,
                'total_pending' => $pendingPembayaran + $pendingPembatalan + $pendingMember,
            ],
            'charts' => [
                'tahun' => $year,
                'booking_bulanan' => $bookingChart,
                'keuangan_bulanan' => $keuanganChart,
                'status_pie' => $statusPieData,
            ],
            'recent_bookings' => $recentBookings,
        ], 'Berhasil memuat dashboard admin.');
    }
}
