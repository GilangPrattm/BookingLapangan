<?php

namespace App\Services;

use App\Models\JadwalDetail;
use App\Models\JadwalHarian;
use App\Models\Lapangan;
use App\Models\User;
use Carbon\Carbon;

class SlotAvailabilityService
{
    public function getSlotsForDate(Lapangan $lapangan, string $tanggal, string $mode = 'reguler', ?User $user = null): array
    {
        $today = Carbon::today();
        $selectedDate = Carbon::createFromFormat('Y-m-d', $tanggal)->startOfDay();
        $maxRegularDate = $today->copy()->addDays(PricingService::REGULAR_MAX_DAYS_AHEAD);

        $base = [
            'lapangan' => [
                'id' => $lapangan->id,
                'nama_lapangan' => $lapangan->nama_lapangan,
                'tipe' => $lapangan->tipe,
                'harga_per_jam' => (float) $lapangan->harga_per_jam,
                'harga_per_jam_member' => (float) $lapangan->harga_per_jam_member,
                'deskripsi' => $lapangan->deskripsi,
                'foto' => $lapangan->foto ? asset('storage/lapangan/'.$lapangan->foto) : null,
            ],
            'tanggal' => $tanggal,
            'mode' => $mode,
            'min_date' => $today->toDateString(),
            'max_date' => $mode === 'reguler' ? $maxRegularDate->toDateString() : null,
            'available_count' => 0,
            'slots' => [],
        ];

        if ($selectedDate->lt($today)) {
            return [
                ...$base,
                'hari_status' => 'kadaluarsa',
                'message' => 'Anda tidak dapat memesan jadwal di masa lalu.',
            ];
        }

        if ($mode === 'reguler' && $selectedDate->gt($maxRegularDate)) {
            return [
                ...$base,
                'hari_status' => 'tidak_tersedia',
                'message' => 'Pemesanan reguler hanya dibuka untuk 7 hari ke depan (maksimal '.$maxRegularDate->format('d/m/Y').').',
            ];
        }

        $harian = JadwalHarian::where('lapangan_id', $lapangan->id)
            ->whereDate('tanggal', $tanggal)
            ->first();

        if (! $harian) {
            return [
                ...$base,
                'hari_status' => 'belum_tersedia',
                'message' => 'Jadwal untuk tanggal ini belum tersedia.',
            ];
        }

        if ($harian->status_hari !== 'tersedia') {
            $msg = match ($harian->status_hari) {
                'penuh' => 'Jadwal penuh untuk tanggal ini.',
                'libur' => 'Lapangan libur pada tanggal ini.',
                default => 'Jadwal tidak tersedia untuk tanggal ini.',
            };

            return [
                ...$base,
                'hari_status' => $harian->status_hari,
                'message' => $msg,
            ];
        }

        $details = JadwalDetail::with(['jadwalWaktu', 'booking:id,user_id,status,expired_at'])
            ->where('jadwal_harian_id', $harian->id)
            ->get()
            ->sortBy(fn (JadwalDetail $d) => $d->jadwalWaktu?->jam_mulai ?? '99:99:99')
            ->values();

        $isToday = $selectedDate->isSameDay($today);
        $currentTime = now()->format('H:i:s');
        $harga = $mode === 'member'
            ? (float) $lapangan->harga_per_jam_member
            : (float) $lapangan->harga_per_jam;

        $availableCount = 0;
        $slots = $details->map(function (JadwalDetail $jd) use ($isToday, $currentTime, $user, $harga, &$availableCount) {
            $jamMulai = $jd->jadwalWaktu->jam_mulai;
            $jamSelesai = $jd->jadwalWaktu->jam_selesai;
            $status = 'tersedia';

            if ($isToday && $jamMulai < $currentTime) {
                $status = 'lewat';
            } elseif ($jd->status === 'dibooking') {
                $status = 'dibooking';
            } elseif ($jd->status === 'hold') {
                $booking = $jd->booking;
                $isActiveHold = $booking && $booking->status === 'hold' && $booking->expired_at && $booking->expired_at->isFuture();

                if ($isActiveHold) {
                    $status = ($user && $booking->user_id === $user->id)
                        ? 'hold_saya'
                        : 'hold_orang_lain';
                }
            }

            if ($status === 'tersedia') {
                $availableCount++;
            }

            return [
                'jadwal_detail_id' => $jd->id,
                'jadwal_waktu_id' => $jd->jadwal_waktu_id,
                'jam_mulai' => substr($jamMulai, 0, 5),
                'jam_selesai' => substr($jamSelesai, 0, 5),
                'jam_display' => substr($jamMulai, 0, 5).' - '.substr($jamSelesai, 0, 5),
                'harga' => $harga,
                'status' => $status,
            ];
        })->all();

        return [
            ...$base,
            'hari_status' => 'tersedia',
            'hari' => $harian->hari,
            'message' => null,
            'available_count' => $availableCount,
            'slots' => $slots,
        ];
    }
}
