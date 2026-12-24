<?php

namespace Tests\Feature;

use App\Models\Faq;
use App\Models\Fasilitas;
use App\Models\Lapangan;
use App\Models\Produk;
use App\Models\Saran;
use App\Models\User;
use App\Models\WebConfig;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PublicApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_home_endpoint_returns_active_courts_config_and_anonymized_testimonials(): void
    {
        WebConfig::create(['total_lapangan' => 4, 'jam_operasional' => '07-23', 'min_dp_persen' => 50]);
        Lapangan::create(['nama_lapangan' => 'Lap Aktif', 'tipe' => 'VIP', 'harga_per_jam' => 45000, 'harga_per_jam_member' => 30000, 'status' => 'aktif']);
        Lapangan::create(['nama_lapangan' => 'Lap Tutup', 'tipe' => 'Reguler', 'harga_per_jam' => 40000, 'harga_per_jam_member' => 25000, 'status' => 'nonaktif']);
        Fasilitas::create(['icon' => '🚗', 'nama' => 'Parkir', 'deskripsi' => 'Luas']);
        Faq::create(['pertanyaan' => 'DP?', 'jawaban' => '50%']);

        Saran::create(['nama' => 'Rahasia', 'email' => 'r@example.com', 'kategori' => 'fasilitas', 'rating' => 5, 'pesan' => 'Mantap sekali!', 'is_anonim' => true]);
        Saran::create(['nama' => 'Citra', 'email' => 'c@example.com', 'kategori' => 'pelayanan', 'rating' => 4, 'pesan' => 'Bagus dan ramah.', 'is_anonim' => false]);

        $response = $this->getJson('/api/v1/public/home');

        $response->assertOk()
            ->assertJsonPath('data.web_config.min_dp_persen', 50)
            ->assertJsonCount(1, 'data.lapangans')
            ->assertJsonCount(1, 'data.fasilitas')
            ->assertJsonCount(1, 'data.faqs')
            ->assertJsonCount(2, 'data.testimoni');

        $names = collect($response->json('data.testimoni'))->pluck('nama')->all();
        $this->assertContains('Pengguna', $names);
        $this->assertNotContains('Rahasia', $names);
    }

    public function test_lapangan_produk_testimoni_and_faq_endpoints(): void
    {
        $active = Lapangan::create(['nama_lapangan' => 'Lap 1', 'tipe' => 'VIP', 'harga_per_jam' => 45000, 'harga_per_jam_member' => 30000, 'status' => 'aktif']);
        $inactive = Lapangan::create(['nama_lapangan' => 'Lap Off', 'tipe' => 'Standar', 'harga_per_jam' => 35000, 'harga_per_jam_member' => 25000, 'status' => 'nonaktif']);

        Produk::create(['nama_produk' => 'Air Mineral', 'harga' => 5000, 'kategori' => 'Minuman', 'status' => 'aktif']);
        Produk::create(['nama_produk' => 'Produk Off', 'harga' => 5000, 'kategori' => 'Minuman', 'status' => 'nonaktif']);

        $this->getJson('/api/v1/lapangan')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/v1/lapangan/{$active->id}")->assertOk()->assertJsonPath('data.nama_lapangan', 'Lap 1');
        $this->getJson("/api/v1/lapangan/{$inactive->id}")->assertNotFound();
        $this->getJson('/api/v1/produk')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/faq')->assertOk();
    }

    public function test_saran_requires_auth_and_uses_authenticated_user_identity(): void
    {
        $this->postJson('/api/v1/saran', [
            'kategori' => 'fasilitas',
            'rating' => 5,
            'pesan' => 'Lapangan sangat bersih!',
        ])->assertUnauthorized();

        $user = User::factory()->create([
            'nama' => 'Nama Asli',
            'email' => 'asli@example.com',
        ]);
        Sanctum::actingAs($user);

        // Invalid rating rejected
        $this->postJson('/api/v1/saran', [
            'kategori' => 'fasilitas',
            'rating' => 9,
            'pesan' => 'Rating ngawur',
        ])->assertUnprocessable()->assertJsonValidationErrors(['rating']);

        // Spoofed nama/email ignored
        $this->postJson('/api/v1/saran', [
            'nama' => 'Palsu',
            'email' => 'palsu@example.com',
            'kategori' => 'booking',
            'rating' => 5,
            'pesan' => 'Booking cepat dan mudah!',
            'is_anonim' => false,
        ])->assertCreated()
            ->assertJsonPath('data.nama', 'Nama Asli');

        $this->assertDatabaseHas('sarans', [
            'user_id' => $user->id,
            'nama' => 'Nama Asli',
            'email' => 'asli@example.com',
            'rating' => 5,
        ]);
    }
}
