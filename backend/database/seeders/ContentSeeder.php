<?php

namespace Database\Seeders;

use App\Models\Faq;
use App\Models\Fasilitas;
use App\Models\WebConfig;
use Illuminate\Database\Seeder;

class ContentSeeder extends Seeder
{
    public function run(): void
    {
        WebConfig::updateOrCreate(
            ['id' => 1],
            [
                'total_lapangan' => 4,
                'jam_operasional' => '07-23',
                'min_dp_persen' => 50,
            ]
        );

        $fasilitas = [
            ['icon' => '🚗', 'nama' => 'Parkir Luas', 'deskripsi' => 'Area parkir motor & mobil aman dan gratis.'],
            ['icon' => '🕌', 'nama' => 'Mushola', 'deskripsi' => 'Tempat ibadah bersih dan nyaman.'],
            ['icon' => '🚿', 'nama' => 'Kamar Mandi', 'deskripsi' => 'Toilet & kamar bilas yang terawat.'],
            ['icon' => '🥤', 'nama' => 'Kantin & WiFi', 'deskripsi' => 'Minuman dingin dan koneksi internet gratis.'],
        ];

        foreach ($fasilitas as $item) {
            Fasilitas::updateOrCreate(['nama' => $item['nama']], $item);
        }

        $faqs = [
            [
                'pertanyaan' => 'Bagaimana cara melakukan booking lapangan di SportField?',
                'jawaban' => 'Pilih lapangan dan tanggal pada menu Lapangan (maksimal H+7 untuk reguler), pilih slot jam tersedia, lalu lanjutkan ke pembayaran DP 50% atau Lunas dan unggah bukti transfer.',
            ],
            [
                'pertanyaan' => 'Apakah saya bisa mengubah jadwal atau membatalkan booking?',
                'jawaban' => 'Booking reguler dapat diubah jadwal (maksimal 1x per sesi) atau diajukan pembatalan per sesi minimal 5 jam sebelum jadwal bermain.',
            ],
            [
                'pertanyaan' => 'Apa keuntungan mendaftar paket Membership?',
                'jawaban' => 'Member mendapatkan harga spesial per jam, jaminan jadwal rutin (4/8/12 sesi, 1 slot per minggu, boleh lintas bulan untuk paket 2–3 bulan), serta kuota ubah jadwal hingga 3x selama masa aktif.',
            ],
        ];

        foreach ($faqs as $faq) {
            Faq::updateOrCreate(['pertanyaan' => $faq['pertanyaan']], $faq);
        }
    }
}
