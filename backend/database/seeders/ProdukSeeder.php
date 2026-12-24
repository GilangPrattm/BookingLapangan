<?php

namespace Database\Seeders;

use App\Models\Produk;
use Illuminate\Database\Seeder;

class ProdukSeeder extends Seeder
{
    public function run(): void
    {
        $produks = [
            ['nama_produk' => 'Air Mineral 600ml', 'harga' => 5000, 'kategori' => 'Minuman', 'deskripsi' => 'Air mineral dingin penyegar latihan.', 'status' => 'aktif'],
            ['nama_produk' => 'Minuman Isotonik', 'harga' => 10000, 'kategori' => 'Minuman', 'deskripsi' => 'Mengembalikan cairan tubuh setelah bermain.', 'status' => 'aktif'],
            ['nama_produk' => 'Shuttlecock (1 Slop)', 'harga' => 95000, 'kategori' => 'Perlengkapan', 'deskripsi' => '1 slop isi 12 kok bulu berkualitas.', 'status' => 'aktif'],
            ['nama_produk' => 'Sewa Raket (Per Jam)', 'harga' => 15000, 'kategori' => 'Perlengkapan', 'deskripsi' => 'Raket cadangan siap pakai.', 'status' => 'aktif'],
            ['nama_produk' => 'Grip Handuk Raket', 'harga' => 12000, 'kategori' => 'Perlengkapan', 'deskripsi' => 'Grip anti-slip menyerap keringat.', 'status' => 'aktif'],
        ];

        foreach ($produks as $row) {
            Produk::updateOrCreate(
                ['nama_produk' => $row['nama_produk']],
                $row
            );
        }
    }
}
