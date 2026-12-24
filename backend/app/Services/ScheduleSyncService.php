<?php

namespace App\Services;

use App\Models\JadwalDetail;
use App\Models\JadwalHarian;
use App\Models\JadwalWaktu;
use App\Models\JamOperasional;
use App\Models\Lapangan;
use App\Models\LogSinkronisasi;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class ScheduleSyncService
{
    private const HARI_MAP = [
        'Monday' => 'Senin',
        'Tuesday' => 'Selasa',
        'Wednesday' => 'Rabu',
        'Thursday' => 'Kamis',
        'Friday' => 'Jumat',
        'Saturday' => 'Sabtu',
        'Sunday' => 'Minggu',
    ];

    /**
     * Sinkronisasi jadwal harian, master slot waktu (1 jam), dan detail slot.
     * Bersifat idempotent: aman dijalankan berulang kali tanpa membuat duplikat.
     */
    public function sync(int $days = 150): LogSinkronisasi
    {
        return DB::transaction(function () use ($days) {
            $today = Carbon::today();
            $lapangans = Lapangan::where('status', 'aktif')->get(['id']);
            $jamOps = JamOperasional::all()->keyBy('hari');
            $now = now();

            $newHarianRows = [];
            $newWaktuRows = [];
            $seenWaktu = [];

            for ($i = 0; $i < $days; $i++) {
                $date = $today->copy()->addDays($i);
                $tanggal = $date->toDateString();
                $hari = self::HARI_MAP[$date->format('l')] ?? 'Senin';
                $ops = $jamOps->get($hari);

                if (! $ops) {
                    continue;
                }

                $startHour = Carbon::createFromFormat('H:i:s', $ops->jam_buka);
                $endHour = Carbon::createFromFormat('H:i:s', $ops->jam_tutup);

                foreach ($lapangans as $lap) {
                    $newHarianRows[] = [
                        'lapangan_id' => $lap->id,
                        'tanggal' => $tanggal,
                        'hari' => $hari,
                        'status_hari' => 'tersedia',
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];

                    $cursor = $startHour->copy();
                    while ($cursor->lt($endHour)) {
                        $jamMulai = $cursor->format('H:i:s');
                        $jamSelesai = $cursor->copy()->addHour()->format('H:i:s');
                        $key = "{$lap->id}|{$jamMulai}|{$jamSelesai}";

                        if (! isset($seenWaktu[$key])) {
                            $seenWaktu[$key] = true;
                            $newWaktuRows[] = [
                                'lapangan_id' => $lap->id,
                                'jam_mulai' => $jamMulai,
                                'jam_selesai' => $jamSelesai,
                                'created_at' => $now,
                                'updated_at' => $now,
                            ];
                        }

                        $cursor->addHour();
                    }
                }
            }

            $insertedHarian = 0;
            foreach (array_chunk($newHarianRows, 500) as $chunk) {
                $insertedHarian += JadwalHarian::insertOrIgnore($chunk);
            }

            $insertedWaktu = 0;
            foreach (array_chunk($newWaktuRows, 500) as $chunk) {
                $insertedWaktu += JadwalWaktu::insertOrIgnore($chunk);
            }

            $endDate = $today->copy()->addDays(max(0, $days - 1))->toDateString();
            $harians = JadwalHarian::whereDate('tanggal', '>=', $today->toDateString())
                ->whereDate('tanggal', '<=', $endDate)
                ->whereIn('lapangan_id', $lapangans->pluck('id'))
                ->get(['id', 'lapangan_id', 'hari']);

            $waktusByLap = JadwalWaktu::whereIn('lapangan_id', $lapangans->pluck('id'))
                ->get(['id', 'lapangan_id', 'jam_mulai', 'jam_selesai'])
                ->groupBy('lapangan_id');

            $detailRows = [];
            foreach ($harians as $harian) {
                $ops = $jamOps->get($harian->hari);
                if (! $ops) {
                    continue;
                }

                $lapWaktus = $waktusByLap->get($harian->lapangan_id, collect());
                foreach ($lapWaktus as $waktu) {
                    if ($waktu->jam_mulai >= $ops->jam_buka && $waktu->jam_selesai <= $ops->jam_tutup) {
                        $detailRows[] = [
                            'jadwal_harian_id' => $harian->id,
                            'jadwal_waktu_id' => $waktu->id,
                            'status' => 'tersedia',
                            'booking_id' => null,
                            'member_jadwal_id' => null,
                            'created_at' => $now,
                            'updated_at' => $now,
                        ];
                    }
                }
            }

            $insertedDetail = 0;
            foreach (array_chunk($detailRows, 1000) as $chunk) {
                $insertedDetail += JadwalDetail::insertOrIgnore($chunk);
            }

            $pesan = "Sinkronisasi {$days} hari selesai. Lapangan: {$lapangans->count()} | Harian baru: {$insertedHarian} | Waktu baru: {$insertedWaktu} | Slot baru: {$insertedDetail}";

            return LogSinkronisasi::create([
                'waktu_sinkron' => $now,
                'jumlah_lapangan' => $lapangans->count(),
                'jumlah_jadwal_harian' => $insertedHarian,
                'jumlah_jadwal_waktu' => $insertedWaktu,
                'pesan' => $pesan,
            ]);
        });
    }
}
