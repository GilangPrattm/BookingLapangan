<?php

namespace Database\Seeders;

use App\Models\JamOperasional;
use Illuminate\Database\Seeder;

class JamOperasionalSeeder extends Seeder
{
    /**
     * Keputusan pemilik proyek (Opsi B):
     * Senin - Sabtu: 07:00 - 23:00
     * Minggu: 08:00 - 22:00
     */
    public function run(): void
    {
        $jadwal = [
            ['hari' => 'Senin', 'jam_buka' => '07:00:00', 'jam_tutup' => '23:00:00'],
            ['hari' => 'Selasa', 'jam_buka' => '07:00:00', 'jam_tutup' => '23:00:00'],
            ['hari' => 'Rabu', 'jam_buka' => '07:00:00', 'jam_tutup' => '23:00:00'],
            ['hari' => 'Kamis', 'jam_buka' => '07:00:00', 'jam_tutup' => '23:00:00'],
            ['hari' => 'Jumat', 'jam_buka' => '07:00:00', 'jam_tutup' => '23:00:00'],
            ['hari' => 'Sabtu', 'jam_buka' => '07:00:00', 'jam_tutup' => '23:00:00'],
            ['hari' => 'Minggu', 'jam_buka' => '08:00:00', 'jam_tutup' => '22:00:00'],
        ];

        foreach ($jadwal as $row) {
            JamOperasional::updateOrCreate(
                ['hari' => $row['hari']],
                ['jam_buka' => $row['jam_buka'], 'jam_tutup' => $row['jam_tutup']]
            );
        }
    }
}
