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

class AdminApiTest extends TestCase
{
    use RefreshDatabase;

    private function seedBase(): array
    {
        foreach (['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as $hari) {
            JamOperasional::create(['hari' => $hari, 'jam_buka' => '07:00:00', 'jam_tutup' => '23:00:00']);
        }
        JamOperasional::create(['hari' => 'Minggu', 'jam_buka' => '08:00:00', 'jam_tutup' => '22:00:00']);

        $admin = User::factory()->admin()->create();
        $user = User::factory()->create();

        $lap = Lapangan::create([
            'nama_lapangan' => 'Lapangan 1',
            'tipe' => 'VIP',
            'harga_per_jam' => 50000,
            'harga_per_jam_member' => 30000,
            'status' => 'aktif',
        ]);

        $produk = Produk::create([
            'nama_produk' => 'Kok Yonex',
            'harga' => 15000,
            'kategori' => 'Alat',
            'status' => 'aktif',
        ]);

        $date = Carbon::today()->addDays(1)->toDateString();
        $harian = JadwalHarian::create([
            'lapangan_id' => $lap->id,
            'tanggal' => $date,
            'hari' => 'Senin',
            'status_hari' => 'tersedia',
        ]);

        $w1 = JadwalWaktu::create(['lapangan_id' => $lap->id, 'jam_mulai' => '18:00:00', 'jam_selesai' => '19:00:00']);
        $w2 = JadwalWaktu::create(['lapangan_id' => $lap->id, 'jam_mulai' => '19:00:00', 'jam_selesai' => '20:00:00']);
        $w3 = JadwalWaktu::create(['lapangan_id' => $lap->id, 'jam_mulai' => '20:00:00', 'jam_selesai' => '21:00:00']);

        $d1 = JadwalDetail::create(['jadwal_harian_id' => $harian->id, 'jadwal_waktu_id' => $w1->id, 'status' => 'tersedia']);
        $d2 = JadwalDetail::create(['jadwal_harian_id' => $harian->id, 'jadwal_waktu_id' => $w2->id, 'status' => 'tersedia']);
        $d3 = JadwalDetail::create(['jadwal_harian_id' => $harian->id, 'jadwal_waktu_id' => $w3->id, 'status' => 'tersedia']);

        return compact('admin', 'user', 'lap', 'produk', 'date', 'harian', 'w1', 'w2', 'w3', 'd1', 'd2', 'd3');
    }

    public function test_admin_endpoints_reject_non_admin_users(): void
    {
        $ctx = $this->seedBase();
        Sanctum::actingAs($ctx['user']);

        $this->getJson('/api/v1/admin/dashboard')->assertForbidden();
        $this->getJson('/api/v1/admin/keuangan')->assertForbidden();
        $this->getJson('/api/v1/admin/members')->assertForbidden();
    }

    public function test_walk_in_validates_consecutive_slots_and_records_keuangan(): void
    {
        $ctx = $this->seedBase();
        Sanctum::actingAs($ctx['admin']);

        // Slot tidak berurutan (18:00 dan 20:00) harus ditolak 422
        $this->postJson('/api/v1/admin/bookings/walk-in', [
            'lapangan_id' => $ctx['lap']->id,
            'tanggal' => $ctx['date'],
            'jadwal_waktu_ids' => [$ctx['w1']->id, $ctx['w3']->id],
        ])->assertUnprocessable();

        // Slot berurutan + produk 2 qty => 2*50000 + 2*15000 = 130000
        $res = $this->postJson('/api/v1/admin/bookings/walk-in', [
            'lapangan_id' => $ctx['lap']->id,
            'tanggal' => $ctx['date'],
            'jadwal_waktu_ids' => [$ctx['w1']->id, $ctx['w2']->id],
            'produk' => [['produk_id' => $ctx['produk']->id, 'qty' => 2]],
            'method' => 'tunai',
        ])->assertCreated()
            ->assertJsonPath('data.status', 'disetujui')
            ->assertJsonPath('data.payment_status', 'lunas')
            ->assertJsonPath('data.total_amount', 130000);

        $bookingId = $res->json('data.id');
        $this->assertSame('dibooking', $ctx['d1']->fresh()->status);
        $this->assertSame('dibooking', $ctx['d2']->fresh()->status);
        $this->assertDatabaseHas('keuangans', [
            'booking_id' => $bookingId,
            'jenis' => 'pemasukan',
            'jumlah' => 130000,
        ]);

        // Invoice terstruktur siap cetak
        $this->getJson("/api/v1/admin/bookings/{$bookingId}/invoice")
            ->assertOk()
            ->assertJsonPath('data.grand_total', 130000);
    }

    public function test_payment_validation_is_idempotent_and_settle_completes_booking(): void
    {
        $ctx = $this->seedBase();
        Sanctum::actingAs($ctx['admin']);

        $booking = Booking::create([
            'kode_booking' => 'RGLR-TEST-9999',
            'user_id' => $ctx['user']->id,
            'lapangan_id' => $ctx['lap']->id,
            'tipe_booking' => 'reguler',
            'tanggal' => $ctx['date'],
            'status' => 'menunggu',
            'dp_amount' => 0,
            'total_amount' => 100000,
            'remaining_amount' => 100000,
            'payment_status' => 'menunggu_verifikasi',
        ]);
        $pay = Pembayaran::create([
            'booking_id' => $booking->id,
            'tipe' => 'DP',
            'amount' => 50000,
            'method' => 'qris',
            'status_verifikasi' => 'menunggu',
        ]);

        // Validasi DP 50% -> belum_lunas, dp_bayar, 1 entri keuangan
        $this->postJson("/api/v1/admin/pembayaran/{$pay->id}/validate", ['aksi' => 'valid'])
            ->assertOk()
            ->assertJsonPath('data.booking_status', 'belum_lunas')
            ->assertJsonPath('data.remaining_amount', 50000);

        // Validasi ulang harus ditolak 422 (idempotent, tidak double entry keuangans)
        $this->postJson("/api/v1/admin/pembayaran/{$pay->id}/validate", ['aksi' => 'valid'])
            ->assertUnprocessable();

        $this->assertSame(1, Keuangan::where('pembayaran_id', $pay->id)->count());

        // Pelunasan offline -> disetujui & lunas
        $this->postJson("/api/v1/admin/bookings/{$booking->id}/settle", ['method' => 'tunai'])
            ->assertOk()
            ->assertJsonPath('data.status', 'disetujui')
            ->assertJsonPath('data.payment_status', 'lunas');

        $this->assertSame(2, Keuangan::where('booking_id', $booking->id)->count());
    }

    public function test_refund_approve_and_reject_rules(): void
    {
        Storage::fake('local');
        $ctx = $this->seedBase();
        Sanctum::actingAs($ctx['admin']);

        $r1 = PembatalanBooking::create([
            'user_id' => $ctx['user']->id,
            'nama_lapangan' => 'Lapangan 1',
            'tanggal_main' => $ctx['date'],
            'jam_main' => '18:00 - 19:00',
            'nama_pengaju' => $ctx['user']->nama,
            'bank_ewallet' => 'BCA',
            'nomor_rekening' => '123456',
            'atas_nama' => 'Budi',
            'jumlah_refund' => 25000,
            'status' => 'pending',
            'requested_at' => now(),
        ]);

        // Approve tanpa bukti_refund -> 422
        $this->postJson("/api/v1/admin/pembatalan/{$r1->id}/approve", [])->assertUnprocessable();

        // Approve dengan bukti -> approved & processed_by terisi
        $this->post("/api/v1/admin/pembatalan/{$r1->id}/approve", [
            'bukti_refund' => UploadedFile::fake()->image('refund.png'),
            'keterangan' => 'Sudah ditransfer',
        ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.processed_by', $ctx['admin']->id);

        $r2 = PembatalanBooking::create([
            'user_id' => $ctx['user']->id,
            'nama_lapangan' => 'Lapangan 1',
            'tanggal_main' => $ctx['date'],
            'jam_main' => '19:00 - 20:00',
            'nama_pengaju' => $ctx['user']->nama,
            'bank_ewallet' => 'BCA',
            'nomor_rekening' => '123456',
            'atas_nama' => 'Budi',
            'jumlah_refund' => 25000,
            'status' => 'pending',
            'requested_at' => now(),
        ]);

        // Reject tanpa keterangan -> 422
        $this->postJson("/api/v1/admin/pembatalan/{$r2->id}/reject", [])->assertUnprocessable();

        $this->postJson("/api/v1/admin/pembatalan/{$r2->id}/reject", [
            'keterangan' => 'Data rekening tidak cocok',
        ])->assertOk()->assertJsonPath('data.status', 'rejected');
    }

    public function test_member_validate_and_reject_release_slots(): void
    {
        $ctx = $this->seedBase();
        Sanctum::actingAs($ctx['admin']);

        $m1 = Member::create([
            'kode_member' => 'MMBR00000101',
            'user_id' => $ctx['user']->id,
            'lapangan_id' => $ctx['lap']->id,
            'durasi_bulan' => 1,
            'tanggal_mulai' => $ctx['date'],
            'tanggal_berakhir' => Carbon::today()->addDays(25)->toDateString(),
            'method' => 'qris',
            'total_bayar' => 120000,
            'status' => 'pending',
        ]);
        $mj1 = MemberJadwal::create([
            'member_id' => $m1->id,
            'lapangan_id' => $ctx['lap']->id,
            'tanggal_booking' => $ctx['date'],
            'jam_mulai' => '18:00:00',
            'jam_selesai' => '19:00:00',
            'harga_per_jam_member' => 30000,
            'jadwal_detail_id' => $ctx['d1']->id,
            'status' => 'pending',
        ]);
        $ctx['d1']->update(['status' => 'dibooking', 'member_jadwal_id' => $mj1->id]);

        // Reject member -> status ditolak, slot kembali tersedia!
        $this->postJson("/api/v1/admin/members/{$m1->id}/reject", [
            'alasan_penolakan' => 'Bukti transfer buram',
        ])->assertOk()
            ->assertJsonPath('data.status', 'ditolak')
            ->assertJsonPath('data.alasan_penolakan', 'Bukti transfer buram');
        $this->assertSame('tersedia', $ctx['d1']->fresh()->status);

        // Validate member -> status aktif, role user berubah member, tercatat di keuangans
        $m2 = Member::create([
            'kode_member' => 'MMBR00000102',
            'user_id' => $ctx['user']->id,
            'lapangan_id' => $ctx['lap']->id,
            'durasi_bulan' => 1,
            'tanggal_mulai' => $ctx['date'],
            'tanggal_berakhir' => Carbon::today()->addDays(25)->toDateString(),
            'method' => 'qris',
            'total_bayar' => 120000,
            'status' => 'pending',
        ]);
        $this->postJson("/api/v1/admin/members/{$m2->id}/validate")
            ->assertOk()
            ->assertJsonPath('data.status', 'aktif')
            ->assertJsonPath('data.user_role', 'member');

        $this->assertDatabaseHas('keuangans', [
            'kategori' => 'Membership',
            'jumlah' => 120000,
        ]);
    }

    public function test_pengeluaran_auto_syncs_keuangan_and_admin_cannot_self_delete(): void
    {
        $ctx = $this->seedBase();
        Sanctum::actingAs($ctx['admin']);

        // Create pengeluaran -> auto-create keuangans
        $created = $this->postJson('/api/v1/admin/pengeluaran', [
            'tanggal' => now()->toDateString(),
            'kategori' => 'Listrik',
            'keterangan' => 'Token listrik bulanan',
            'jumlah' => 250000,
        ])->assertCreated();

        $pid = $created->json('data.id');
        $this->assertDatabaseHas('keuangans', [
            'pengeluaran_id' => $pid,
            'jenis' => 'pengeluaran',
            'jumlah' => 250000,
        ]);

        // Update pengeluaran -> auto-update keuangans
        $this->putJson("/api/v1/admin/pengeluaran/{$pid}", ['jumlah' => 300000])->assertOk();
        $this->assertDatabaseHas('keuangans', [
            'pengeluaran_id' => $pid,
            'jumlah' => 300000,
        ]);

        // Delete pengeluaran -> auto-delete keuangans
        $this->deleteJson("/api/v1/admin/pengeluaran/{$pid}")->assertOk();
        $this->assertDatabaseMissing('keuangans', ['pengeluaran_id' => $pid]);

        // Admin tidak bisa hapus dirinya sendiri
        $this->deleteJson("/api/v1/admin/admins/{$ctx['admin']->id}")->assertUnprocessable();

        // Sync jadwal idempotent (2x jalan tidak duplikat)
        $this->postJson('/api/v1/admin/jadwal/sync', ['days' => 3])->assertOk();
        $countFirst = JadwalDetail::count();
        $this->postJson('/api/v1/admin/jadwal/sync', ['days' => 3])->assertOk();
        $this->assertSame($countFirst, JadwalDetail::count());

        // Dashboard admin KPI
        $this->getJson('/api/v1/admin/dashboard')
            ->assertOk()
            ->assertJsonStructure(['data' => ['kpi', 'notifications', 'charts', 'recent_bookings']]);
    }

    public function test_scheduler_commands_work_properly(): void
    {
        $ctx = $this->seedBase();

        // 1. Hold expired
        $expiredHold = Booking::create([
            'kode_booking' => 'RGLR-EXP-0001',
            'user_id' => $ctx['user']->id,
            'lapangan_id' => $ctx['lap']->id,
            'tipe_booking' => 'reguler',
            'tanggal' => $ctx['date'],
            'expired_at' => now()->subMinute(),
            'status' => 'hold',
            'dp_amount' => 0,
            'total_amount' => 50000,
            'remaining_amount' => 50000,
            'payment_status' => 'belum_bayar',
        ]);
        $ctx['d1']->update(['status' => 'hold', 'booking_id' => $expiredHold->id]);

        $this->artisan('bookings:release-expired')->assertSuccessful();
        $this->assertSame('tersedia', $ctx['d1']->fresh()->status);
        $this->assertDatabaseMissing('bookings', ['id' => $expiredHold->id]);

        // 2. Complete past booking
        $pastBooking = Booking::create([
            'kode_booking' => 'RGLR-PAST-0001',
            'user_id' => $ctx['user']->id,
            'lapangan_id' => $ctx['lap']->id,
            'tipe_booking' => 'reguler',
            'tanggal' => Carbon::today()->subDay()->toDateString(),
            'status' => 'disetujui',
            'dp_amount' => 0,
            'total_amount' => 50000,
            'remaining_amount' => 0,
            'payment_status' => 'lunas',
        ]);
        DetailBooking::create([
            'booking_id' => $pastBooking->id,
            'jadwal_waktu_id' => $ctx['w1']->id,
            'harga' => 50000,
            'status' => 'aktif',
        ]);

        $this->artisan('bookings:complete-past')->assertSuccessful();
        $this->assertSame('selesai', $pastBooking->fresh()->status);

        // 3. Deactivate expired member
        $ctx['user']->role = 'member';
        $ctx['user']->save();
        $expiredMember = Member::create([
            'kode_member' => 'MMBR00000999',
            'user_id' => $ctx['user']->id,
            'lapangan_id' => $ctx['lap']->id,
            'durasi_bulan' => 1,
            'tanggal_mulai' => Carbon::today()->subDays(35)->toDateString(),
            'tanggal_berakhir' => Carbon::today()->subDay()->toDateString(),
            'method' => 'qris',
            'total_bayar' => 120000,
            'status' => 'aktif',
        ]);
        $mj = MemberJadwal::create([
            'member_id' => $expiredMember->id,
            'lapangan_id' => $ctx['lap']->id,
            'tanggal_booking' => Carbon::today()->subDays(5)->toDateString(),
            'jam_mulai' => '18:00:00',
            'jam_selesai' => '19:00:00',
            'harga_per_jam_member' => 30000,
            'status' => 'aktif',
        ]);

        $this->artisan('members:deactivate-expired')->assertSuccessful();
        $this->assertSame('nonaktif', $expiredMember->fresh()->status);
        $this->assertSame('nonaktif', $mj->fresh()->status);
        $this->assertSame('user', $ctx['user']->fresh()->role);

        // 4. Sync schedules command
        $this->artisan('schedules:sync --days=2')->assertSuccessful();
    }
}
