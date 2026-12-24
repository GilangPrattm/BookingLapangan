<?php

namespace App\Console\Commands;

use App\Services\ScheduleSyncService;
use Illuminate\Console\Command;

class SyncSchedules extends Command
{
    protected $signature = 'schedules:sync {--days=150 : Jumlah hari ke depan untuk disinkronisasi}';

    protected $description = 'Menjalankan sinkronisasi jadwal harian dan slot waktu lapangan secara idempotent.';

    public function handle(ScheduleSyncService $syncService): int
    {
        $days = min(365, max(1, (int) $this->option('days')));
        $log = $syncService->sync($days);

        $this->info($log->pesan);

        return self::SUCCESS;
    }
}
