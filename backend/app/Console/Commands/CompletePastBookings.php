<?php

namespace App\Console\Commands;

use App\Models\Booking;
use Carbon\Carbon;
use Illuminate\Console\Command;

class CompletePastBookings extends Command
{
    protected $signature = 'bookings:complete-past';

    protected $description = 'Mengubah status booking disetujui yang waktu mainnya sudah lewat menjadi selesai.';

    public function handle(): int
    {
        $now = now();
        $completed = 0;

        $bookings = Booking::with(['details' => fn ($q) => $q->where('status', 'aktif')->with('jadwalWaktu')])
            ->where('status', 'disetujui')
            ->get();

        foreach ($bookings as $booking) {
            if (! $booking->tanggal) {
                continue;
            }

            $latestEnd = null;
            foreach ($booking->details as $detail) {
                $jamSelesai = $detail->jadwalWaktu?->jam_selesai;
                if (! $jamSelesai) {
                    continue;
                }
                $end = Carbon::parse($booking->tanggal->toDateString().' '.$jamSelesai);
                if (! $latestEnd || $end->gt($latestEnd)) {
                    $latestEnd = $end;
                }
            }

            // Jika tidak ada detail waktu, fallback ke akhir hari tanggal main
            if (! $latestEnd) {
                $latestEnd = Carbon::parse($booking->tanggal->toDateString())->endOfDay();
            }

            if ($latestEnd->lt($now)) {
                $booking->status = 'selesai';
                $booking->save();
                $completed++;
            }
        }

        $this->info("Berhasil menyelesaikan {$completed} booking yang sudah lewat waktu main.");

        return self::SUCCESS;
    }
}
