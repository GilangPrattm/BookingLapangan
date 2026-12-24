<?php

namespace App\Http\Controllers\Api\V1\User;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\DetailBooking;
use App\Models\Member;
use App\Models\Pembayaran;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UserDashboardController extends Controller
{
    use ApiResponse;

    private const BULAN_INDO = [
        1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
        5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
        9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
    ];

    public function show(Request $request): JsonResponse
    {
        $user = $request->user();
        $now = now();
        $currentDate = $now->toDateString();
        $currentTime = $now->format('H:i:s');
        $currentYear = (int) $now->year;

        // Status member aktif
        $activeMember = Member::with('lapangan:id,nama_lapangan')
            ->where('user_id', $user->id)
            ->where('status', 'aktif')
            ->whereDate('tanggal_berakhir', '>=', $currentDate)
            ->latest('id')
            ->first();

        // Total order non-hold
        $totalOrder = Booking::where('user_id', $user->id)
            ->where('status', '!=', 'hold')
            ->count();

        // Total durasi jam dari booking reguler aktif/selesai
        $totalDurasiJam = DetailBooking::whereHas('booking', function ($q) use ($user) {
            $q->where('user_id', $user->id)
                ->whereIn('status', ['belum_lunas', 'disetujui', 'selesai']);
        })->where('status', 'aktif')->count();

        // Total pengeluaran (pembayaran valid + member aktif/nonaktif terverifikasi)
        $bookingSpend = (float) Pembayaran::whereHas('booking', function ($q) use ($user) {
            $q->where('user_id', $user->id);
        })->where('status_verifikasi', 'valid')->sum('amount');

        $memberSpend = (float) Member::where('user_id', $user->id)
            ->whereIn('status', ['aktif', 'nonaktif'])
            ->sum('total_bayar');

        // Booking reguler aktif yang belum lewat (untuk KPI jadwal_aktif & next_booking)
        $upcomingBookings = Booking::with([
            'lapangan:id,nama_lapangan',
            'details' => fn ($q) => $q->where('status', 'aktif')->with('jadwalWaktu:id,jam_mulai,jam_selesai'),
        ])
            ->where('user_id', $user->id)
            ->where('tipe_booking', 'reguler')
            ->whereNotIn('status', ['hold', 'dibatalkan', 'ditolak', 'selesai'])
            ->where('payment_status', '!=', 'dibatalkan')
            ->where(function ($q) use ($now) {
                $q->whereNull('expired_at')->orWhere('expired_at', '>', $now);
            })
            ->whereDate('tanggal', '>=', $currentDate)
            ->orderBy('tanggal')
            ->get()
            ->filter(function (Booking $b) use ($currentDate, $currentTime) {
                if ($b->details->isEmpty()) {
                    return false;
                }
                if ($b->tanggal->toDateString() > $currentDate) {
                    return true;
                }
                $maxJamSelesai = $b->details->max(fn (DetailBooking $d) => $d->jadwalWaktu?->jam_selesai);

                return $maxJamSelesai && $maxJamSelesai >= $currentTime;
            })
            ->sortBy(function (Booking $b) {
                $minJam = $b->details->min(fn (DetailBooking $d) => $d->jadwalWaktu?->jam_mulai) ?? '23:59:59';

                return $b->tanggal->toDateString().' '.$minJam;
            })
            ->values();

        $next = $upcomingBookings->first();
        $nextBooking = $next ? [
            'id' => $next->id,
            'kode_booking' => $next->kode_booking,
            'nama_lapangan' => $next->lapangan?->nama_lapangan,
            'tanggal' => $next->tanggal->toDateString(),
            'jam_mulai' => substr((string) $next->details->min(fn (DetailBooking $d) => $d->jadwalWaktu?->jam_mulai), 0, 5),
            'jam_selesai' => substr((string) $next->details->max(fn (DetailBooking $d) => $d->jadwalWaktu?->jam_selesai), 0, 5),
            'status' => $next->status,
            'payment_status' => $next->payment_status,
        ] : null;

        // Grafik aktivitas bermain tahun berjalan (kompatibel MySQL & SQLite)
        $monthlyCounts = array_fill(1, 12, 0);
        Booking::where('user_id', $user->id)
            ->where('status', '!=', 'hold')
            ->whereYear('tanggal', $currentYear)
            ->get(['tanggal'])
            ->each(function (Booking $b) use (&$monthlyCounts) {
                $month = (int) $b->tanggal->month;
                $monthlyCounts[$month]++;
            });

        $activityChart = [];
        for ($m = 1; $m <= 12; $m++) {
            $activityChart[] = [
                'bulan' => self::BULAN_INDO[$m],
                'total' => $monthlyCounts[$m],
            ];
        }

        // Lapangan favorit (top 3)
        $favoriteFields = Booking::select('lapangan_id', DB::raw('COUNT(*) as total_booking'))
            ->with('lapangan:id,nama_lapangan,tipe')
            ->where('user_id', $user->id)
            ->whereNotIn('status', ['hold', 'dibatalkan', 'ditolak'])
            ->groupBy('lapangan_id')
            ->orderByDesc('total_booking')
            ->limit(3)
            ->get()
            ->map(fn ($row) => [
                'lapangan_id' => $row->lapangan_id,
                'nama_lapangan' => $row->lapangan?->nama_lapangan,
                'tipe' => $row->lapangan?->tipe,
                'total_booking' => (int) $row->total_booking,
            ])->all();

        return $this->successResponse([
            'is_member_active' => $activeMember !== null,
            'active_member' => $activeMember ? [
                'id' => $activeMember->id,
                'kode_member' => $activeMember->kode_member,
                'nama_lapangan' => $activeMember->lapangan?->nama_lapangan,
                'durasi_bulan' => $activeMember->durasi_bulan,
                'tanggal_mulai' => $activeMember->tanggal_mulai?->toDateString(),
                'tanggal_berakhir' => $activeMember->tanggal_berakhir?->toDateString(),
                'status' => $activeMember->status,
            ] : null,
            'stats' => [
                'total_order' => $totalOrder,
                'jadwal_aktif' => $upcomingBookings->count(),
                'total_durasi_jam' => $totalDurasiJam,
                'total_pengeluaran' => round($bookingSpend + $memberSpend, 2),
            ],
            'activity_chart' => $activityChart,
            'next_booking' => $nextBooking,
            'favorite_fields' => $favoriteFields,
        ], 'Berhasil memuat dashboard pengguna.');
    }
}
