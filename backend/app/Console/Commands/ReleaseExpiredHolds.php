<?php

namespace App\Console\Commands;

use App\Models\Booking;
use App\Models\JadwalDetail;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ReleaseExpiredHolds extends Command
{
    protected $signature = 'bookings:release-expired';

    protected $description = 'Melepas slot hold reguler dan member yang sudah melewati batas waktu expired_at.';

    public function handle(): int
    {
        $releasedCount = DB::transaction(function () {
            $expiredBookings = Booking::where('status', 'hold')
                ->whereNotNull('expired_at')
                ->where('expired_at', '<=', now())
                ->orderBy('id')
                ->lockForUpdate()
                ->get(['id']);

            $released = 0;

            if ($expiredBookings->isNotEmpty()) {
                $ids = $expiredBookings->pluck('id')->all();

                $released += JadwalDetail::whereIn('booking_id', $ids)
                    ->where('status', 'hold')
                    ->update([
                        'status' => 'tersedia',
                        'booking_id' => null,
                    ]);

                Booking::whereIn('id', $ids)->delete();
            }

            // Bersihkan hold yatim jika booking induknya sudah terhapus
            $released += JadwalDetail::where('status', 'hold')
                ->whereNull('booking_id')
                ->update(['status' => 'tersedia']);

            return $released;
        });

        $this->info("Berhasil melepas {$releasedCount} slot hold yang sudah kadaluarsa.");

        return self::SUCCESS;
    }
}
