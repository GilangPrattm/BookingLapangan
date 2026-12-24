<?php

namespace Database\Seeders;

use App\Models\Lapangan;
use Illuminate\Database\Seeder;

class LapanganSeeder extends Seeder
{
    public function run(): void
    {
        $lapangans = [
            [
                'nama_lapangan' => 'Lapangan 1 (Karpet Vinyl)',
                'tipe' => 'VIP',
                'harga_per_jam' => 45000,
                'harga_per_jam_member' => 30000,
                'deskripsi' => 'Lapangan indoor karpet vinyl standar internasional dengan pencahayaan LED merata.',
                'status' => 'aktif',
            ],
            [
                'nama_lapangan' => 'Lapangan 2 (Karpet Vinyl)',
                'tipe' => 'Reguler',
                'harga_per_jam' => 40000,
                'harga_per_jam_member' => 25000,
                'deskripsi' => 'Lapangan indoor nyaman dengan sirkulasi udara baik, cocok untuk latihan rutin.',
                'status' => 'aktif',
            ],
            [
                'nama_lapangan' => 'Lapangan 3 (Karpet Vinyl)',
                'tipe' => 'Reguler',
                'harga_per_jam' => 40000,
                'harga_per_jam_member' => 25000,
                'deskripsi' => 'Lapangan indoor bebas silau dengan net dan garis batas baru.',
                'status' => 'aktif',
            ],
            [
                'nama_lapangan' => 'Lapangan 4 (Kayu Parket)',
                'tipe' => 'Standar',
                'harga_per_jam' => 35000,
                'harga_per_jam_member' => 25000,
                'deskripsi' => 'Lapangan lantai parket ekonomis untuk sparring santai bersama teman.',
                'status' => 'aktif',
            ],
        ];

        foreach ($lapangans as $row) {
            Lapangan::updateOrCreate(
                ['nama_lapangan' => $row['nama_lapangan']],
                $row
            );
        }
    }
}
