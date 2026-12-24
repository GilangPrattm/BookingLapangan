<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\DetailBooking;
use App\Models\JadwalWaktu;
use App\Models\Lapangan;
use App\Models\Member;
use App\Models\Pembayaran;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UserProfileAndDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_requires_auth_and_returns_accurate_stats(): void
    {
        $this->getJson('/api/v1/me/dashboard')->assertUnauthorized();

        $user = User::factory()->create();
        $lap = Lapangan::create([
            'nama_lapangan' => 'Lap 1',
            'tipe' => 'VIP',
            'harga_per_jam' => 45000,
            'harga_per_jam_member' => 30000,
            'status' => 'aktif',
        ]);
        $jw = JadwalWaktu::create([
            'lapangan_id' => $lap->id,
            'jam_mulai' => '19:00:00',
            'jam_selesai' => '20:00:00',
        ]);

        Member::create([
            'kode_member' => 'MMBR00000001',
            'user_id' => $user->id,
            'lapangan_id' => $lap->id,
            'durasi_bulan' => 1,
            'tanggal_mulai' => now()->toDateString(),
            'tanggal_berakhir' => now()->addMonth()->toDateString(),
            'method' => 'qris',
            'total_bayar' => 120000,
            'status' => 'aktif',
        ]);

        $booking = Booking::create([
            'kode_booking' => 'RGLR-TEST-0001',
            'user_id' => $user->id,
            'lapangan_id' => $lap->id,
            'tipe_booking' => 'reguler',
            'tanggal' => now()->addDays(2)->toDateString(),
            'status' => 'disetujui',
            'total_amount' => 45000,
            'remaining_amount' => 0,
            'payment_status' => 'lunas',
        ]);

        DetailBooking::create([
            'booking_id' => $booking->id,
            'jadwal_waktu_id' => $jw->id,
            'harga' => 45000,
            'status' => 'aktif',
        ]);

        Pembayaran::create([
            'booking_id' => $booking->id,
            'tipe' => 'Pelunasan',
            'amount' => 45000,
            'method' => 'qris',
            'status_verifikasi' => 'valid',
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/v1/me/dashboard')
            ->assertOk()
            ->assertJsonPath('data.is_member_active', true)
            ->assertJsonPath('data.stats.total_order', 1)
            ->assertJsonPath('data.stats.jadwal_aktif', 1)
            ->assertJsonPath('data.stats.total_durasi_jam', 1)
            ->assertJsonPath('data.stats.total_pengeluaran', 165000)
            ->assertJsonPath('data.next_booking.kode_booking', 'RGLR-TEST-0001')
            ->assertJsonCount(12, 'data.activity_chart')
            ->assertJsonCount(1, 'data.favorite_fields');
    }

    public function test_update_profile_ignores_email_change_and_enforces_unique_username(): void
    {
        User::factory()->create(['username' => 'takenuser']);
        $user = User::factory()->create([
            'username' => 'myuser',
            'email' => 'original@example.com',
        ]);
        Sanctum::actingAs($user);

        // Duplicate username rejected
        $this->putJson('/api/v1/me/profile', [
            'nama' => 'Updated',
            'username' => 'takenuser',
            'no_hp' => '081234567890',
        ])->assertUnprocessable()->assertJsonValidationErrors(['username']);

        // Email cannot be changed
        $this->putJson('/api/v1/me/profile', [
            'nama' => 'Budi Baru',
            'username' => 'budibaru',
            'email' => 'hacked@example.com',
            'no_hp' => '089876543210',
            'pekerjaan' => 'Lainnya',
            'pekerjaan_lain' => 'Pelatih',
        ])->assertOk()
            ->assertJsonPath('data.nama', 'Budi Baru')
            ->assertJsonPath('data.email', 'original@example.com');

        $this->assertSame('original@example.com', $user->fresh()->email);
    }

    public function test_upload_profile_photo_validates_image_and_replaces_old_file(): void
    {
        Storage::fake('public');

        $user = User::factory()->create();
        Sanctum::actingAs($user);

        // Reject non-image file
        $this->post('/api/v1/me/profile/photo', [
            'foto_profil' => UploadedFile::fake()->create('shell.php', 10, 'application/x-php'),
        ], ['Accept' => 'application/json'])->assertUnprocessable();

        // Upload valid image
        $this->post('/api/v1/me/profile/photo', [
            'foto_profil' => UploadedFile::fake()->image('avatar1.png', 200, 200),
        ], ['Accept' => 'application/json'])->assertOk();

        $firstFile = $user->fresh()->foto_profil;
        Storage::disk('public')->assertExists('profiles/'.$firstFile);

        // Upload replacement image -> old file deleted
        $this->post('/api/v1/me/profile/photo', [
            'foto_profil' => UploadedFile::fake()->image('avatar2.jpg', 200, 200),
        ], ['Accept' => 'application/json'])->assertOk();

        $secondFile = $user->fresh()->foto_profil;
        Storage::disk('public')->assertMissing('profiles/'.$firstFile);
        Storage::disk('public')->assertExists('profiles/'.$secondFile);
    }
}
