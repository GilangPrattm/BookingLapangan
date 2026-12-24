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
use App\Models\Pembayaran;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MemberAndHistoryApiTest extends TestCase
{
    use RefreshDatabase;

    private function seedBase(): array
    {
        foreach (['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as $hari) {
            JamOperasional::create(['hari' => $hari, 'jam_buka' => '07:00:00', 'jam_tutup' => '23:00:00']);
        }
        JamOperasional::create(['hari' => 'Minggu', 'jam_buka' => '08:00:00', 'jam_tutup' => '22:00:00']);

        $lap = Lapangan::create([
            'nama_lapangan' => 'Lapangan 1',
            'tipe' => 'VIP',
            'harga_per_jam' => 45000,
            'harga_per_jam_member' => 25000,
            'status' => 'aktif',
        ]);

        $w1 = JadwalWaktu::create(['lapangan_id' => $lap->id, 'jam_mulai' => '18:00:00', 'jam_selesai' => '19:00:00']);
        $w2 = JadwalWaktu::create(['lapangan_id' => $lap->id, 'jam_mulai' => '19:00:00', 'jam_selesai' => '20:00:00']);
        $w3 = JadwalWaktu::create(['lapangan_id' => $lap->id, 'jam_mulai' => '20:00:00', 'jam_selesai' => '21:00:00']);

        return compact('lap', 'w1', 'w2', 'w3');
    }

    private function makeRegularDay(Lapangan $lap, string $tanggal, array $waktus): array
    {
        $harian = JadwalHarian::create([
            'lapangan_id' => $lap->id,
            'tanggal' => $tanggal,
            'hari' => 'Senin',
            'status_hari' => 'tersedia',
        ]);
        $details = [];
        foreach ($waktus as $w) {
            $details[$w->id] = JadwalDetail::create([
                'jadwal_harian_id' => $harian->id,
                'jadwal_waktu_id' => $w->id,
                'status' => 'tersedia',
            ]);
        }

        return compact('harian', 'details');
    }

    public function test_member_click_locks_slot_enforces_iso_week_cross_month_and_calculates_total_server_side(): void
    {
        Storage::fake('local');
        $base = $this->seedBase();
        $lap = $base['lap'];
        $w1 = $base['w1'];

        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $start = Carbon::today()->addDays(2)->startOfWeek()->addWeeks(1);
        $d1 = $start->toDateString();
        $dSameWeek = $start->copy()->addDays(2)->toDateString();
        $d2 = $start->copy()->addWeeks(1)->toDateString();
        $d3 = $start->copy()->addWeeks(2)->toDateString();
        $d4 = $start->copy()->addWeeks(5)->toDateString(); // lintas bulan aman!

        // User A klik slot 1 -> langsung dikunci 10 menit
        Sanctum::actingAs($userA);
        $this->postJson('/api/v1/members/slots/hold', [
            'lapangan_id' => $lap->id,
            'tanggal' => $d1,
            'jadwal_waktu_id' => $w1->id,
        ])->assertOk()->assertJsonCount(1, 'data.slots');

        // User B tidak bisa mengunci slot yang sama -> 409 Conflict!
        Sanctum::actingAs($userB);
        $this->postJson('/api/v1/members/slots/hold', [
            'lapangan_id' => $lap->id,
            'tanggal' => $d1,
            'jadwal_waktu_id' => $w1->id,
        ])->assertStatus(409);

        // User A tidak bisa pilih 2 slot dalam minggu ISO yang sama
        Sanctum::actingAs($userA);
        $this->postJson('/api/v1/members/slots/hold', [
            'lapangan_id' => $lap->id,
            'tanggal' => $dSameWeek,
            'jadwal_waktu_id' => $w1->id,
        ])->assertUnprocessable();

        // User A melengkapi 4 slot (lintas bulan)
        foreach ([$d2, $d3, $d4] as $dt) {
            $this->postJson('/api/v1/members/slots/hold', [
                'lapangan_id' => $lap->id,
                'tanggal' => $dt,
                'jadwal_waktu_id' => $w1->id,
            ])->assertOk();
        }

        // Submit member (total_bayar palsu = 1 harus diabaikan -> 4 x 25000 = 100000)
        $submit = $this->post('/api/v1/members', [
            'lapangan_id' => $lap->id,
            'durasi_bulan' => 1,
            'metode_pembayaran' => 'qris',
            'total_bayar' => 1,
            'bukti_pembayaran' => UploadedFile::fake()->image('member_bukti.png'),
        ], ['Accept' => 'application/json']);

        $submit->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.total_bayar', 100000)
            ->assertJsonPath('data.total_sesi', 4);

        // Status member sekarang pending -> blokir pendaftaran baru
        $this->getJson('/api/v1/members/status')->assertOk()->assertJsonPath('data.status', 'pending');
        $this->postJson('/api/v1/members/slots/hold', [
            'lapangan_id' => $lap->id,
            'tanggal' => $start->copy()->addWeeks(8)->toDateString(),
            'jadwal_waktu_id' => $w1->id,
        ])->assertUnprocessable();

        // File bukti member hanya bisa diakses owner & admin (bukan User B)
        $filename = Member::firstOrFail()->bukti_pembayaran;
        $this->get("/api/v1/files/bukti-pembayaran/{$filename}")->assertOk();

        Sanctum::actingAs($userB);
        $this->get("/api/v1/files/bukti-pembayaran/{$filename}")->assertForbidden();

        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);
        $this->get("/api/v1/files/bukti-pembayaran/{$filename}")->assertOk();
    }

    public function test_regular_reschedule_and_per_session_cancel_refund(): void
    {
        $base = $this->seedBase();
        $lap = $base['lap'];
        $date = Carbon::today()->addDays(2)->toDateString();
        $day = $this->makeRegularDay($lap, $date, [$base['w1'], $base['w2'], $base['w3']]);

        $user = User::factory()->create();
        $other = User::factory()->create();

        // Booking 2 sesi (w1 & w2 = 90000, DP 50% = 45000)
        $booking = Booking::create([
            'kode_booking' => 'RGLR-TEST-0010',
            'user_id' => $user->id,
            'lapangan_id' => $lap->id,
            'tipe_booking' => 'reguler',
            'tanggal' => $date,
            'status' => 'belum_lunas',
            'dp_amount' => 45000,
            'total_amount' => 90000,
            'remaining_amount' => 45000,
            'payment_status' => 'dp_bayar',
        ]);

        $det1 = DetailBooking::create(['booking_id' => $booking->id, 'jadwal_waktu_id' => $base['w1']->id, 'harga' => 45000, 'status' => 'aktif']);
        $det2 = DetailBooking::create(['booking_id' => $booking->id, 'jadwal_waktu_id' => $base['w2']->id, 'harga' => 45000, 'status' => 'aktif']);
        $day['details'][$base['w1']->id]->update(['status' => 'dibooking', 'booking_id' => $booking->id]);
        $day['details'][$base['w2']->id]->update(['status' => 'dibooking', 'booking_id' => $booking->id]);

        Pembayaran::create(['booking_id' => $booking->id, 'tipe' => 'DP', 'amount' => 45000, 'method' => 'qris', 'status_verifikasi' => 'valid']);

        // User lain ditolak 403
        Sanctum::actingAs($other);
        $this->getJson("/api/v1/me/bookings/{$booking->id}")->assertForbidden();

        // Owner bisa melihat detail + QR
        Sanctum::actingAs($user);
        $this->getJson("/api/v1/me/bookings/{$booking->id}")
            ->assertOk()
            ->assertJsonPath('data.qr_payload', "BOOKING:{$booking->kode_booking}|VALID");

        // Reschedule sesi 1 dari w1 -> w3
        $this->postJson("/api/v1/me/bookings/sessions/{$det1->id}/reschedule", [
            'tanggal_baru' => $date,
            'jadwal_waktu_id' => $base['w3']->id,
        ])->assertOk();

        $this->assertSame('tersedia', $day['details'][$base['w1']->id]->fresh()->status);
        $this->assertSame('dibooking', $day['details'][$base['w3']->id]->fresh()->status);

        // Reschedule kedua pada sesi 1 ditolak (maks 1x)
        $this->postJson("/api/v1/me/bookings/sessions/{$det1->id}/reschedule", [
            'tanggal_baru' => $date,
            'jadwal_waktu_id' => $base['w1']->id,
        ])->assertUnprocessable();

        // Cancel & refund HANYA sesi 1 -> sesi 2 & booking induk tetap aktif!
        // Refund proporsional DP: floor(45000 * (45000 / 90000)) = 22500
        $this->postJson("/api/v1/me/bookings/sessions/{$det1->id}/cancel-request", [
            'bank_ewallet' => 'BCA',
            'nomor_rekening' => '1234567890',
            'atas_nama' => 'Budi Santoso',
        ])->assertCreated()
            ->assertJsonPath('data.jumlah_refund', 22500)
            ->assertJsonPath('data.booking_fully_cancelled', false);

        $this->assertSame('dibatalkan', $det1->fresh()->status);
        $this->assertSame('aktif', $det2->fresh()->status);
        $this->assertSame('belum_lunas', $booking->fresh()->status);
        $this->assertSame('tersedia', $day['details'][$base['w3']->id]->fresh()->status);
        $this->assertSame('dibooking', $day['details'][$base['w2']->id]->fresh()->status);

        // Cancel sesi 2 (sesi terakhir) -> booking induk berubah dibatalkan!
        $this->postJson("/api/v1/me/bookings/sessions/{$det2->id}/cancel-request", [
            'bank_ewallet' => 'BCA',
            'nomor_rekening' => '1234567890',
            'atas_nama' => 'Budi Santoso',
        ])->assertCreated()
            ->assertJsonPath('data.booking_fully_cancelled', true);

        $this->assertSame('dibatalkan', $booking->fresh()->status);
    }

    public function test_member_reschedule_enforces_active_period_and_quota_3(): void
    {
        $base = $this->seedBase();
        $lap = $base['lap'];
        $user = User::factory()->create(['role' => 'member']);

        $start = Carbon::today()->addDays(1);
        $end = Carbon::today()->addDays(20);

        $member = Member::create([
            'kode_member' => 'MMBR00000005',
            'user_id' => $user->id,
            'lapangan_id' => $lap->id,
            'durasi_bulan' => 1,
            'tanggal_mulai' => $start->toDateString(),
            'tanggal_berakhir' => $end->toDateString(),
            'method' => 'qris',
            'total_bayar' => 100000,
            'status' => 'aktif',
        ]);

        $day = $this->makeRegularDay($lap, $start->toDateString(), [$base['w1'], $base['w2'], $base['w3']]);

        $mj = MemberJadwal::create([
            'member_id' => $member->id,
            'lapangan_id' => $lap->id,
            'tanggal_booking' => $start->toDateString(),
            'jam_mulai' => '18:00:00',
            'jam_selesai' => '19:00:00',
            'harga_per_jam_member' => 25000,
            'jadwal_detail_id' => $day['details'][$base['w1']->id]->id,
            'status' => 'aktif',
        ]);
        $day['details'][$base['w1']->id]->update(['status' => 'dibooking', 'member_jadwal_id' => $mj->id]);

        Sanctum::actingAs($user);

        // Di luar masa aktif paket -> ditolak!
        $this->postJson("/api/v1/me/members/sessions/{$mj->id}/reschedule", [
            'tanggal_baru' => $end->copy()->addDays(2)->toDateString(),
            'jadwal_waktu_id' => $base['w2']->id,
        ])->assertUnprocessable();

        // Reschedule 3x di dalam masa aktif berhasil
        $this->postJson("/api/v1/me/members/sessions/{$mj->id}/reschedule", [
            'tanggal_baru' => $start->toDateString(),
            'jadwal_waktu_id' => $base['w2']->id,
        ])->assertOk()->assertJsonPath('data.sisa_ubah', 2);

        $this->postJson("/api/v1/me/members/sessions/{$mj->id}/reschedule", [
            'tanggal_baru' => $start->toDateString(),
            'jadwal_waktu_id' => $base['w3']->id,
        ])->assertOk()->assertJsonPath('data.sisa_ubah', 1);

        $this->postJson("/api/v1/me/members/sessions/{$mj->id}/reschedule", [
            'tanggal_baru' => $start->toDateString(),
            'jadwal_waktu_id' => $base['w1']->id,
        ])->assertOk()->assertJsonPath('data.sisa_ubah', 0);

        // Reschedule ke-4 ditolak!
        $this->postJson("/api/v1/me/members/sessions/{$mj->id}/reschedule", [
            'tanggal_baru' => $start->toDateString(),
            'jadwal_waktu_id' => $base['w2']->id,
        ])->assertUnprocessable();

        // Pastikan history member tersimpan dengan detail_booking_id = NULL
        $this->assertDatabaseHas('history_ubah_jadwals', [
            'detail_booking_id' => null,
            'member_id' => $member->id,
            'tipe' => 'member',
        ]);
    }
}
