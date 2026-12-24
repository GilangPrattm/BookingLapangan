<?php

namespace Tests\Feature;

use App\Models\Lapangan;
use App\Models\Member;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecurityAuthorizationAndUploadTest extends TestCase
{
    use RefreshDatabase;

    public function test_rbac_idor_file_access_and_mime_upload_validation(): void
    {
        Storage::fake('local');

        $admin = User::factory()->admin()->create();
        $owner = User::factory()->create();
        $stranger = User::factory()->create();

        // 1. Guest & non-admin ditolak dari route admin
        $this->getJson('/api/v1/admin/dashboard')->assertUnauthorized();
        $this->getJson('/api/v1/admin/users')->assertUnauthorized();

        Sanctum::actingAs($owner);
        $this->getJson('/api/v1/admin/dashboard')->assertForbidden();
        $this->postJson('/api/v1/admin/lapangan', [])->assertForbidden();

        // 2. Upload file berbahaya (.php) ditolak di upload foto profil & lapangan
        $fakePhp = UploadedFile::fake()->create('exploit.php', 10, 'application/x-php');
        $this->post('/api/v1/me/profile/photo', [
            'foto_profil' => $fakePhp,
        ], ['Accept' => 'application/json'])->assertUnprocessable();

        // 3. IDOR file privat: owner & admin bisa akses, stranger ditolak 403, path traversal ditolak 400
        Storage::disk('local')->put('bukti_pembayaran/secret_owner.png', 'dummy-png-bytes');
        $lap = Lapangan::create([
            'nama_lapangan' => 'Lapangan Test',
            'tipe' => 'Reguler',
            'harga_per_jam' => 40000,
            'harga_per_jam_member' => 25000,
            'status' => 'aktif',
        ]);
        Member::create([
            'kode_member' => 'MMBR-SEC-001',
            'user_id' => $owner->id,
            'lapangan_id' => $lap->id,
            'durasi_bulan' => 1,
            'tanggal_mulai' => Carbon::today()->toDateString(),
            'tanggal_berakhir' => Carbon::today()->addDays(25)->toDateString(),
            'bukti_pembayaran' => 'secret_owner.png',
            'method' => 'qris',
            'total_bayar' => 100000,
            'status' => 'pending',
        ]);

        // Owner OK
        $this->get('/api/v1/files/bukti-pembayaran/secret_owner.png')->assertOk();

        // Admin OK
        Sanctum::actingAs($admin);
        $this->get('/api/v1/files/bukti-pembayaran/secret_owner.png')->assertOk();

        // Stranger Forbidden + path traversal ditolak 400 + tipe invalid 404
        Sanctum::actingAs($stranger);
        $this->get('/api/v1/files/bukti-pembayaran/secret_owner.png')->assertForbidden();
        $this->get('/api/v1/files/bukti-pembayaran/..secret.png')->assertStatus(400);
        $this->get('/api/v1/files/bukti-lain/secret_owner.png')->assertStatus(404);
    }

    public function test_sanctum_identifies_frontend_origin_as_stateful_for_csrf(): void
    {
        $frontendReq = Request::create('/api/v1/auth/login', 'POST', [], [], [], [
            'HTTP_ORIGIN' => 'http://localhost:3000',
            'HTTP_REFERER' => 'http://localhost:3000/login',
        ]);
        $externalReq = Request::create('/api/v1/auth/login', 'POST', [], [], [], [
            'HTTP_ORIGIN' => 'https://untrusted.example.com',
            'HTTP_REFERER' => 'https://untrusted.example.com/',
        ]);

        $this->assertTrue(EnsureFrontendRequestsAreStateful::fromFrontend($frontendReq));
        $this->assertFalse(EnsureFrontendRequestsAreStateful::fromFrontend($externalReq));
    }
}
