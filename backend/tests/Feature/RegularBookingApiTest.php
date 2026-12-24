<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\JadwalDetail;
use App\Models\JadwalHarian;
use App\Models\JadwalWaktu;
use App\Models\Lapangan;
use App\Models\Produk;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RegularBookingApiTest extends TestCase
{
    use RefreshDatabase;

    private function seedCourtWithSlots(string $nama, float $harga, string $tanggal): array
    {
        $lap = Lapangan::create([
            'nama_lapangan' => $nama,
            'tipe' => 'VIP',
            'harga_per_jam' => $harga,
            'harga_per_jam_member' => 25000,
            'status' => 'aktif',
        ]);

        $harian = JadwalHarian::create([
            'lapangan_id' => $lap->id,
            'tanggal' => $tanggal,
            'hari' => 'Senin',
            'status_hari' => 'tersedia',
        ]);

        $w1 = JadwalWaktu::create(['lapangan_id' => $lap->id, 'jam_mulai' => '18:00:00', 'jam_selesai' => '19:00:00']);
        $w2 = JadwalWaktu::create(['lapangan_id' => $lap->id, 'jam_mulai' => '19:00:00', 'jam_selesai' => '20:00:00']);

        $d1 = JadwalDetail::create(['jadwal_harian_id' => $harian->id, 'jadwal_waktu_id' => $w1->id, 'status' => 'tersedia']);
        $d2 = JadwalDetail::create(['jadwal_harian_id' => $harian->id, 'jadwal_waktu_id' => $w2->id, 'status' => 'tersedia']);

        return compact('lap', 'harian', 'w1', 'w2', 'd1', 'd2');
    }

    public function test_slots_endpoint_enforces_date_bounds_and_hold_visibility(): void
    {
        $tanggal = now()->addDays(2)->toDateString();
        $data = $this->seedCourtWithSlots('Lap 1', 45000, $tanggal);

        // Past date
        $this->getJson("/api/v1/lapangan/{$data['lap']->id}/slots?tanggal=".now()->subDay()->toDateString())
            ->assertOk()
            ->assertJsonPath('data.hari_status', 'kadaluarsa');

        // > H+7 rejected for reguler mode
        $this->getJson("/api/v1/lapangan/{$data['lap']->id}/slots?tanggal=".now()->addDays(10)->toDateString().'&mode=reguler')
            ->assertOk()
            ->assertJsonPath('data.hari_status', 'tidak_tersedia');

        // Valid date returns 2 available slots
        $this->getJson("/api/v1/lapangan/{$data['lap']->id}/slots?tanggal={$tanggal}")
            ->assertOk()
            ->assertJsonPath('data.hari_status', 'tersedia')
            ->assertJsonPath('data.available_count', 2);
    }

    public function test_checkout_prevents_double_booking_and_ignores_client_prices(): void
    {
        $tanggal = now()->addDays(2)->toDateString();
        $data = $this->seedCourtWithSlots('Lap 1', 45000, $tanggal);

        $userA = User::factory()->create();
        $userB = User::factory()->create();

        // User A checkout dengan mencoba manipulasi harga palsu
        Sanctum::actingAs($userA);
        $respA = $this->postJson('/api/v1/bookings/checkout', [
            'items' => [
                [
                    'lapangan_id' => $data['lap']->id,
                    'tanggal' => $tanggal,
                    'jadwal_waktu_id' => $data['w1']->id,
                    'harga' => 1, // harus diabaikan!
                ],
                [
                    'lapangan_id' => $data['lap']->id,
                    'tanggal' => $tanggal,
                    'jadwal_waktu_id' => $data['w2']->id,
                    'harga' => 1, // harus diabaikan!
                ],
            ],
            'total_amount' => 1, // harus diabaikan!
        ]);

        $respA->assertCreated()
            ->assertJsonPath('data.grand_total_sewa', 90000)
            ->assertJsonPath('data.hold_minutes', 7)
            ->assertJsonPath('data.dp_percentage', 50);

        // User B mencoba mengambil slot yang sama -> 409 Conflict!
        Sanctum::actingAs($userB);
        $this->postJson('/api/v1/bookings/checkout', [
            'items' => [
                [
                    'lapangan_id' => $data['lap']->id,
                    'tanggal' => $tanggal,
                    'jadwal_waktu_id' => $data['w1']->id,
                ],
            ],
        ])->assertStatus(409);

        // Simulasikan hold User A expired -> User B bisa mengambil slot tersebut!
        Booking::where('user_id', $userA->id)->update(['expired_at' => now()->subMinute()]);

        $this->postJson('/api/v1/bookings/checkout', [
            'items' => [
                [
                    'lapangan_id' => $data['lap']->id,
                    'tanggal' => $tanggal,
                    'jadwal_waktu_id' => $data['w1']->id,
                ],
            ],
        ])->assertCreated()
            ->assertJsonPath('data.grand_total_sewa', 45000);
    }

    public function test_multi_court_payment_calculates_products_and_dp_50_percent_server_side(): void
    {
        Storage::fake('local');

        $tanggal = now()->addDays(2)->toDateString();
        $c1 = $this->seedCourtWithSlots('Lap 1', 40000, $tanggal);
        $c2 = $this->seedCourtWithSlots('Lap 2', 50000, $tanggal);
        $produk = Produk::create([
            'nama_produk' => 'Air Mineral',
            'harga' => 5000,
            'kategori' => 'Minuman',
            'status' => 'aktif',
        ]);

        $user = User::factory()->create();
        $other = User::factory()->create();

        Sanctum::actingAs($user);
        $checkout = $this->postJson('/api/v1/bookings/checkout', [
            'items' => [
                ['lapangan_id' => $c1['lap']->id, 'tanggal' => $tanggal, 'jadwal_waktu_id' => $c1['w1']->id],
                ['lapangan_id' => $c2['lap']->id, 'tanggal' => $tanggal, 'jadwal_waktu_id' => $c2['w1']->id],
            ],
        ])->assertCreated();

        $bookingIds = collect($checkout->json('data.bookings'))->pluck('id')->all();
        $this->assertCount(2, $bookingIds);

        // Other user cannot cancel or pay User A's hold
        Sanctum::actingAs($other);
        $this->post('/api/v1/bookings/hold/payment', [
            'booking_ids' => $bookingIds,
            'metode_pembayaran' => 'qris',
            'payment_type' => 'dp',
            'bukti_pembayaran' => UploadedFile::fake()->image('bukti.png'),
        ], ['Accept' => 'application/json'])->assertForbidden();

        // Owner submits invalid PHP file -> rejected 422
        Sanctum::actingAs($user);
        $this->post('/api/v1/bookings/hold/payment', [
            'booking_ids' => $bookingIds,
            'metode_pembayaran' => 'qris',
            'payment_type' => 'dp',
            'bukti_pembayaran' => UploadedFile::fake()->create('evil.php', 5, 'application/x-php'),
        ], ['Accept' => 'application/json'])->assertUnprocessable();

        // Owner submits valid DP 50% payment with 2 bottles of Air Mineral (10000)
        // Grand total = 40000 + 50000 + 10000 = 100000; DP 50% = 50000
        $pay = $this->post('/api/v1/bookings/hold/payment', [
            'booking_ids' => $bookingIds,
            'produk' => [
                ['produk_id' => $produk->id, 'qty' => 2, 'harga_satuan' => 1], // harga_satuan palsu diabaikan
            ],
            'metode_pembayaran' => 'qris',
            'payment_type' => 'dp',
            'bukti_pembayaran' => UploadedFile::fake()->image('bukti.jpg'),
        ], ['Accept' => 'application/json']);

        $pay->assertOk()
            ->assertJsonPath('data.total_sewa', 90000)
            ->assertJsonPath('data.total_produk', 10000)
            ->assertJsonPath('data.grand_total', 100000)
            ->assertJsonPath('data.amount_submitted', 50000)
            ->assertJsonPath('data.remaining_estimate', 50000);

        $this->assertDatabaseHas('booking_produks', [
            'produk_id' => $produk->id,
            'qty' => 2,
            'harga_satuan' => 5000,
            'subtotal' => 10000,
        ]);

        // Slots marked 'dibooking'
        $this->assertSame('dibooking', $c1['d1']->fresh()->status);
        $this->assertSame('dibooking', $c2['d1']->fresh()->status);

        // Sum of pembayaran rows == exact 50000
        $this->assertEquals(50000, Booking::whereIn('id', $bookingIds)->get()->flatMap->pembayarans->sum('amount'));

        // Bukti stored on private (local) disk
        $buktiFilename = Booking::find($bookingIds[0])->pembayarans()->first()->bukti_pembayaran;
        Storage::disk('local')->assertExists('bukti_pembayaran/'.$buktiFilename);
    }

    public function test_cancel_hold_releases_slots_only_for_owner(): void
    {
        $tanggal = now()->addDays(2)->toDateString();
        $data = $this->seedCourtWithSlots('Lap 1', 40000, $tanggal);
        $user = User::factory()->create();
        $other = User::factory()->create();

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/bookings/checkout', [
            'items' => [
                ['lapangan_id' => $data['lap']->id, 'tanggal' => $tanggal, 'jadwal_waktu_id' => $data['w1']->id],
            ],
        ])->assertCreated();

        // Other user cannot release User's hold
        Sanctum::actingAs($other);
        $this->postJson('/api/v1/bookings/hold/cancel')->assertOk()->assertJsonPath('data.released_bookings', 0);
        $this->assertSame('hold', $data['d1']->fresh()->status);

        // Owner cancels hold -> slot released
        Sanctum::actingAs($user);
        $this->postJson('/api/v1/bookings/hold/cancel')->assertOk()->assertJsonPath('data.released_bookings', 1);
        $this->assertSame('tersedia', $data['d1']->fresh()->status);
    }
}
