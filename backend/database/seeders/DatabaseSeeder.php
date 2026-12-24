<?php

namespace Database\Seeders;

use App\Services\ScheduleSyncService;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            AdminSeeder::class,
            JamOperasionalSeeder::class,
            LapanganSeeder::class,
            ProdukSeeder::class,
            ContentSeeder::class,
        ]);

        // Generate jadwal awal 30 hari ke depan (idempotent)
        app(ScheduleSyncService::class)->sync(30);
    }
}
