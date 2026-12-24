<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\DetailBooking;
use App\Models\JadwalDetail;
use App\Models\JadwalHarian;
use App\Models\JadwalWaktu;
use App\Models\JamOperasional;
use App\Models\Keuangan;
use App\Models\Lapangan;
use App\Models\Member;
use App\Models\MemberJadwal;
use App\Models\PembatalanBooking;
use App\Models\Pembayaran;
use App\Models\Produk;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RegularSlotClickLockTest extends TestCase
{
    use RefreshDatabase;

    private function seedCourt(): array
    {
        $lap = Lapangan::create([
            'nama_lapangan' => 'Lapangan 1',
            'tipe' => 'VIP',
            'harga_per_jam' => 50000,
            'harga_per_jam_member' => 30000,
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
        $d1 = JadwalDetail::create(['jadwal_harian_id' => $harian->id, 'jadwal_waktu_id' => $w1->id, 'status' => 'tersedia']);
        $d2 = JadwalDetail::create(['jadwal_harian_id' => $harian->id, 'jadwal_waktu_id' => $w2->id, 'status' => 'tersedia']);

        return compact('lap', 'date', 'w1', 'w2', 'd1', 'd2');
    }

    public function test_clicking_regular_slot_locks_immediately_blocks_other_user_and_can_unhold_or_checkout(): void
    {
        $ctx = $this->seedCourt();
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        // User A klik jam 18:00 -> langsung dikunci 7 menit!
        Sanctum::actingAs($userA);
        $this->postJson('/api/v1/bookings/slots/hold', [
            'lapangan_id' => $ctx['lap']->id,
            'tanggal' => $ctx['date'],
            'jadwal_waktu_id' => $ctx['w1']->id,
        ])->assertOk()
            ->assertJsonPath('data.grand_total_sewa', 50000)
            ->assertJsonCount(1, 'data.bookings.0.slots');

        $this->assertSame('hold', $ctx['d1']->fresh()->status);

        // User B melihat slot itu sebagai hold_orang_lain dan ditolak 409 saat mencoba mengkliknya!
        Sanctum::actingAs($userB);
        $slotsB = $this->getJson("/api/v1/lapangan/{$ctx['lap']->id}/slots?tanggal={$ctx['date']}&mode=reguler")
            ->assertOk()
            ->json('data.slots');
        $this->assertSame('hold_orang_lain', $slotsB[0]['status']);

        $this->postJson('/api/v1/bookings/slots/hold', [
            'lapangan_id' => $ctx['lap']->id,
            'tanggal' => $ctx['date'],
            'jadwal_waktu_id' => $ctx['w1']->id,
        ])->assertStatus(409);

        // User B tidak bisa melepas hold milik User A
        $this->postJson('/api/v1/bookings/slots/unhold', [
            'lapangan_id' => $ctx['lap']->id,
            'tanggal' => $ctx['date'],
            'jadwal_waktu_id' => $ctx['w1']->id,
        ])->assertOk();
        $this->assertSame('hold', $ctx['d1']->fresh()->status);

        // User A melihat slot sebagai hold_saya dan menambah slot kedua (19:00)
        Sanctum::actingAs($userA);
        $slotsA = $this->getJson("/api/v1/lapangan/{$ctx['lap']->id}/slots?tanggal={$ctx['date']}&mode=reguler")
            ->assertOk()
            ->json('data.slots');
        $this->assertSame('hold_saya', $slotsA[0]['status']);

        $this->postJson('/api/v1/bookings/slots/hold', [
            'lapangan_id' => $ctx['lap']->id,
            'tanggal' => $ctx['date'],
            'jadwal_waktu_id' => $ctx['w2']->id,
        ])->assertOk()
            ->assertJsonPath('data.grand_total_sewa', 100000)
            ->assertJsonCount(2, 'data.bookings.0.slots');

        // User A klik checkout dengan slot yang sudah di-hold -> sukses tanpa 409!
        $this->postJson('/api/v1/bookings/checkout', [
            'items' => [
                ['lapangan_id' => $ctx['lap']->id, 'tanggal' => $ctx['date'], 'jadwal_waktu_id' => $ctx['w1']->id],
                ['lapangan_id' => $ctx['lap']->id, 'tanggal' => $ctx['date'], 'jadwal_waktu_id' => $ctx['w2']->id],
            ],
        ])->assertCreated()
            ->assertJsonPath('data.grand_total_sewa', 100000);

        // User A unhold slot 2 -> slot 2 kembali tersedia, total tinggal 50000
        $this->postJson('/api/v1/bookings/slots/unhold', [
            'lapangan_id' => $ctx['lap']->id,
            'tanggal' => $ctx['date'],
            'jadwal_waktu_id' => $ctx['w2']->id,
        ])->assertOk()
            ->assertJsonPath('data.grand_total_sewa', 50000);

        $this->assertSame('tersedia', $ctx['d2']->fresh()->status);
    }
}
