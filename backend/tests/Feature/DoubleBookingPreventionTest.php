<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\DetailBooking;
use App\Models\JadwalDetail;
use App\Models\JadwalHarian;
use App\Models\JadwalWaktu;
use App\Models\JamOperasional;
use App\Models\Lapangan;
use App\Models\Member;
use App\Models\MemberJadwal;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DoubleBookingPreventionTest extends TestCase
{
    use RefreshDatabase;

    private function seedArena(): array
    {
        foreach (['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as $hari) {
            JamOperasional::create(['hari' => $hari, 'jam_buka' => '07:00:00', 'jam_tutup' => '23:00:00']);
        }
        JamOperasional::create(['hari' => 'Minggu', 'jam_buka' => '08:00:00', 'jam_tutup' => '22:00:00']);

        $lap = Lapangan::create([
            'nama_lapangan' => 'Court VIP 1',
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

    public function test_double_booking_prevented_across_checkout_and_click_hold(): void
    {
        $ctx = $this->seedArena();
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        // User A mengunci slot lewat klik langsung
        Sanctum::actingAs($userA);
        $this->postJson('/api/v1/bookings/slots/hold', [
            'lapangan_id' => $ctx['lap']->id,
            'tanggal' => $ctx['date'],
            'jadwal_waktu_id' => $ctx['w1']->id,
        ])->assertOk();

        // User B gagal baik lewat klik hold maupun lewat checkout batch -> 409 Conflict
        Sanctum::actingAs($userB);
        $this->postJson('/api/v1/bookings/slots/hold', [
            'lapangan_id' => $ctx['lap']->id,
            'tanggal' => $ctx['date'],
            'jadwal_waktu_id' => $ctx['w1']->id,
        ])->assertStatus(409);

        $this->postJson('/api/v1/bookings/checkout', [
            'items' => [
                ['lapangan_id' => $ctx['lap']->id, 'tanggal' => $ctx['date'], 'jadwal_waktu_id' => $ctx['w1']->id],
            ],
        ])->assertStatus(409);

        // User B masih bisa memesan slot w2 lalu mencegah User A memakainya lewat checkout
        $this->postJson('/api/v1/bookings/checkout', [
            'items' => [
                ['lapangan_id' => $ctx['lap']->id, 'tanggal' => $ctx['date'], 'jadwal_waktu_id' => $ctx['w2']->id],
            ],
        ])->assertCreated();

        Sanctum::actingAs($userA);
        $this->postJson('/api/v1/bookings/checkout', [
            'items' => [
                ['lapangan_id' => $ctx['lap']->id, 'tanggal' => $ctx['date'], 'jadwal_waktu_id' => $ctx['w2']->id],
            ],
        ])->assertStatus(409);
    }

    public function test_double_booking_prevented_for_member_hold_reschedule_and_walk_in(): void
    {
        $ctx = $this->seedArena();
        $userA = User::factory()->create();
        $userB = User::factory()->create();
        $admin = User::factory()->admin()->create();

        // User A mengunci w1 sebagai Member
        Sanctum::actingAs($userA);
        $this->postJson('/api/v1/members/slots/hold', [
            'lapangan_id' => $ctx['lap']->id,
            'tanggal' => $ctx['date'],
            'jadwal_waktu_id' => $ctx['w1']->id,
        ])->assertOk();

        // User B ditolak 409 saat hold member, reguler, atau walk-in admin pada w1
        Sanctum::actingAs($userB);
        $this->postJson('/api/v1/members/slots/hold', [
            'lapangan_id' => $ctx['lap']->id,
            'tanggal' => $ctx['date'],
            'jadwal_waktu_id' => $ctx['w1']->id,
        ])->assertStatus(409);

        Sanctum::actingAs($admin);
        $this->postJson('/api/v1/admin/bookings/walk-in', [
            'lapangan_id' => $ctx['lap']->id,
            'tanggal' => $ctx['date'],
            'jadwal_waktu_ids' => [$ctx['w1']->id],
        ])->assertStatus(409);

        // User B punya booking reguler di w2, mencoba reschedule ke w1 yang sedang di-hold User A -> 409
        $b = Booking::create([
            'kode_booking' => 'RGLR-DB-001',
            'user_id' => $userB->id,
            'lapangan_id' => $ctx['lap']->id,
            'tipe_booking' => 'reguler',
            'tanggal' => $ctx['date'],
            'status' => 'disetujui',
            'dp_amount' => 0,
            'total_amount' => 50000,
            'remaining_amount' => 0,
            'payment_status' => 'lunas',
        ]);
        $det = DetailBooking::create([
            'booking_id' => $b->id,
            'jadwal_waktu_id' => $ctx['w2']->id,
            'harga' => 50000,
            'status' => 'aktif',
        ]);
        $ctx['d2']->update(['status' => 'dibooking', 'booking_id' => $b->id]);

        Sanctum::actingAs($userB);
        $this->postJson("/api/v1/me/bookings/sessions/{$det->id}/reschedule", [
            'tanggal_baru' => $ctx['date'],
            'jadwal_waktu_id' => $ctx['w1']->id,
        ])->assertStatus(409);

        // Member aktif mencoba reschedule ke w2 yang dibooking reguler -> 409
        $memberUser = User::factory()->create(['role' => 'member']);
        $member = Member::create([
            'kode_member' => 'MMBR-DB-001',
            'user_id' => $memberUser->id,
            'lapangan_id' => $ctx['lap']->id,
            'durasi_bulan' => 1,
            'tanggal_mulai' => Carbon::today()->toDateString(),
            'tanggal_berakhir' => Carbon::today()->addDays(25)->toDateString(),
            'method' => 'qris',
            'total_bayar' => 120000,
            'status' => 'aktif',
        ]);
        $mj = MemberJadwal::create([
            'member_id' => $member->id,
            'lapangan_id' => $ctx['lap']->id,
            'tanggal_booking' => Carbon::today()->addDays(5)->toDateString(),
            'jam_mulai' => '18:00:00',
            'jam_selesai' => '19:00:00',
            'harga_per_jam_member' => 30000,
            'status' => 'aktif',
        ]);

        Sanctum::actingAs($memberUser);
        $this->postJson("/api/v1/me/members/sessions/{$mj->id}/reschedule", [
            'tanggal_baru' => $ctx['date'],
            'jadwal_waktu_id' => $ctx['w2']->id,
        ])->assertStatus(409);
    }
}
