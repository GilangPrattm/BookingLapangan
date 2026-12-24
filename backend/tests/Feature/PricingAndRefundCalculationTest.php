<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\DetailBooking;
use App\Models\JadwalDetail;
use App\Models\JadwalHarian;
use App\Models\JadwalWaktu;
use App\Models\JamOperasional;
use App\Models\Lapangan;
use App\Models\Produk;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PricingAndRefundCalculationTest extends TestCase
{
    use RefreshDatabase;

    public function test_pricing_ignores_client_tampering_across_checkout_payment_member_and_refund(): void
    {
        Storage::fake('local');

        foreach (['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as $hari) {
            JamOperasional::create(['hari' => $hari, 'jam_buka' => '07:00:00', 'jam_tutup' => '23:00:00']);
        }
        JamOperasional::create(['hari' => 'Minggu', 'jam_buka' => '08:00:00', 'jam_tutup' => '22:00:00']);

        $lap = Lapangan::create([
            'nama_lapangan' => 'Lapangan Harga Resmi',
            'tipe' => 'VIP',
            'harga_per_jam' => 60000,
            'harga_per_jam_member' => 35000,
            'status' => 'aktif',
        ]);

        $produk = Produk::create([
            'nama_produk' => 'Kok Premium',
            'harga' => 20000,
            'kategori' => 'Alat',
            'status' => 'aktif',
        ]);

        $date = Carbon::today()->addDays(2)->toDateString();
        $harian = JadwalHarian::create([
            'lapangan_id' => $lap->id,
            'tanggal' => $date,
            'hari' => 'Senin',
            'status_hari' => 'tersedia',
        ]);
        $w1 = JadwalWaktu::create(['lapangan_id' => $lap->id, 'jam_mulai' => '18:00:00', 'jam_selesai' => '19:00:00']);
        $w2 = JadwalWaktu::create(['lapangan_id' => $lap->id, 'jam_mulai' => '19:00:00', 'jam_selesai' => '20:00:00']);
        JadwalDetail::create(['jadwal_harian_id' => $harian->id, 'jadwal_waktu_id' => $w1->id, 'status' => 'tersedia']);
        JadwalDetail::create(['jadwal_harian_id' => $harian->id, 'jadwal_waktu_id' => $w2->id, 'status' => 'tersedia']);

        $user = User::factory()->create();
        Sanctum::actingAs($user);

        // 1. Tamper harga saat checkout reguler -> wajib diabaikan (2 x 60000 = 120000)
        $checkout = $this->postJson('/api/v1/bookings/checkout', [
            'items' => [
                ['lapangan_id' => $lap->id, 'tanggal' => $date, 'jadwal_waktu_id' => $w1->id, 'harga' => 1],
                ['lapangan_id' => $lap->id, 'tanggal' => $date, 'jadwal_waktu_id' => $w2->id, 'harga' => 1],
            ],
            'total_amount' => 1,
        ])->assertCreated()
            ->assertJsonPath('data.grand_total_sewa', 120000);

        $bookingId = $checkout->json('data.bookings.0.id');

        // 2. Tamper amount & harga produk saat payment DP 50%
        // Sewa = 120000, Produk = 3 x 20000 = 60000 -> Grand total = 180000 -> DP 50% = 90000
        $pay = $this->post('/api/v1/bookings/hold/payment', [
            'booking_ids' => [$bookingId],
            'produk' => [['produk_id' => $produk->id, 'qty' => 3, 'harga' => 10]],
            'metode_pembayaran' => 'qris',
            'payment_type' => 'dp',
            'amount' => 100,
            'grand_total' => 100,
            'bukti_pembayaran' => UploadedFile::fake()->image('tf.png'),
        ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.total_sewa', 120000)
            ->assertJsonPath('data.total_produk', 60000)
            ->assertJsonPath('data.grand_total', 180000)
            ->assertJsonPath('data.amount_submitted', 90000)
            ->assertJsonPath('data.remaining_estimate', 90000);

        $this->assertDatabaseHas('booking_produks', [
            'booking_id' => $bookingId,
            'produk_id' => $produk->id,
            'qty' => 3,
            'subtotal' => 60000,
        ]);

        // 3. Refund proporsional dihitung di backend (abaikan jumlah_refund dari client)
        // Simulasikan DP sudah terverifikasi valid (dp_amount=90000, total_amount=180000, harga sesi=60000)
        $booking = Booking::findOrFail($bookingId);
        $booking->update([
            'status' => 'belum_lunas',
            'payment_status' => 'dp_bayar',
            'dp_amount' => 90000,
            'remaining_amount' => 90000,
        ]);
        $detail1 = DetailBooking::where('booking_id', $bookingId)->firstOrFail();

        // floor(60000 * (90000 / 180000)) = 30000
        $this->postJson("/api/v1/me/bookings/sessions/{$detail1->id}/cancel-request", [
            'bank_ewallet' => 'BCA',
            'nomor_rekening' => '987654321',
            'atas_nama' => 'Tester',
            'jumlah_refund' => 9999999,
        ])->assertCreated()
            ->assertJsonPath('data.jumlah_refund', 30000);
    }
}
