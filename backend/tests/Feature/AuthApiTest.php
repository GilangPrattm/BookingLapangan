<?php

namespace Tests\Feature;

use App\Mail\ResetPasswordMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_activates_and_logs_in_user_automatically_without_verification_email(): void
    {
        Mail::fake();

        $response = $this->withHeaders([
            'Origin' => 'http://localhost:3000',
            'Referer' => 'http://localhost:3000/register',
        ])->postJson('/api/v1/auth/register', [
            'nama' => 'Budi Santoso',
            'username' => 'BudiS',
            'email' => 'budi@perusahaan.co.id',
            'no_hp' => '0812-3456-7890',
            'password' => 'Rahasia1',
            'role' => 'admin', // harus diabaikan
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.email', 'budi@perusahaan.co.id')
            ->assertJsonPath('data.no_hp', '+6281234567890')
            ->assertJsonPath('data.role', 'user')
            ->assertJsonPath('data.is_verified', true)
            ->assertJsonPath('message', 'Registrasi berhasil! Anda otomatis masuk.');

        $user = User::where('email', 'budi@perusahaan.co.id')->firstOrFail();
        $this->assertSame('user', $user->role);
        $this->assertSame('+6281234567890', $user->no_hp);
        $this->assertTrue($user->is_verified);
        $this->assertNotNull($user->email_verified_at);
        $this->assertNotNull($user->last_login_at);
        $this->assertDatabaseMissing('email_verification_tokens', ['email' => 'budi@perusahaan.co.id']);

        Mail::assertNothingSent();

        $this->assertAuthenticatedAs($user, 'web');
        $this->getJson('/api/v1/auth/me', [
            'Origin' => 'http://localhost:3000',
            'Referer' => 'http://localhost:3000/dashboard',
        ])->assertOk()->assertJsonPath('data.email', 'budi@perusahaan.co.id');
    }

    public function test_register_rejects_duplicate_username_case_insensitively(): void
    {
        Mail::fake();

        User::factory()->create([
            'username' => 'BudiS',
            'email' => 'pertama@example.com',
        ]);

        $this->postJson('/api/v1/auth/register', [
            'nama' => 'Budi Dua',
            'username' => 'budis',
            'email' => 'kedua@example.com',
            'no_hp' => '81234567890',
            'password' => 'Rahasia1',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['username']);

        $this->postJson('/api/v1/auth/register', [
            'nama' => 'Budi Tiga',
            'username' => 'BUDIS',
            'email' => 'ketiga@example.com',
            'no_hp' => '81234567891',
            'password' => 'Rahasia1',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['username']);
    }

    public function test_register_rejects_weak_password(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'nama' => 'Ani',
            'username' => 'ani123',
            'email' => 'ani@example.com',
            'no_hp' => '81234567890',
            'password' => 'lemah',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['password']);
    }

    public function test_register_requires_and_validates_indonesian_phone_number(): void
    {
        $basePayload = [
            'nama' => 'Ani',
            'username' => 'ani123',
            'email' => 'ani@example.com',
            'password' => 'Rahasia1',
        ];

        $this->postJson('/api/v1/auth/register', $basePayload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['no_hp']);

        $this->postJson('/api/v1/auth/register', [
            ...$basePayload,
            'no_hp' => '12345',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['no_hp']);

        $this->postJson('/api/v1/auth/register', [
            ...$basePayload,
            'no_hp' => '+62 812 3456 7890',
        ])->assertCreated()
            ->assertJsonPath('data.no_hp', '+6281234567890');
    }

    public function test_check_availability_endpoint_checks_case_insensitively(): void
    {
        User::factory()->create([
            'username' => 'Terpakai1',
            'email' => 'terpakai@example.com',
        ]);

        $this->getJson('/api/v1/auth/check-availability?username=terpakai1&email=baru@example.com')
            ->assertOk()
            ->assertJsonPath('data.username_available', false)
            ->assertJsonPath('data.email_available', true);

        $this->getJson('/api/v1/auth/check-availability?username=Tersedia99&email=Terpakai@example.com')
            ->assertOk()
            ->assertJsonPath('data.username_available', true)
            ->assertJsonPath('data.email_available', false);
    }

    public function test_login_respects_case_sensitive_username_and_status_without_email_verification(): void
    {
        $user = User::factory()->create([
            'username' => 'BudiSport',
            'email' => 'budisport@example.com',
            'password' => Hash::make('Password123'),
            'is_verified' => true,
            'status' => 'aktif',
        ]);

        // Wrong case username rejected
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'budisport',
            'password' => 'Password123',
        ])->assertUnauthorized();

        // Exact case username accepted
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'BudiSport',
            'password' => 'Password123',
        ])->assertOk()
            ->assertJsonPath('data.username', 'BudiSport')
            ->assertJsonPath('data.is_member_active', false);

        $this->assertNotNull($user->fresh()->last_login_at);

        // Akun lama yang belum terverifikasi tetap bisa login (verifikasi email sudah dihapus)
        User::factory()->unverified()->create([
            'email' => 'unverified@example.com',
            'password' => Hash::make('Password123'),
        ]);
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'unverified@example.com',
            'password' => 'Password123',
        ])->assertOk();

        // Inactive rejected
        User::factory()->create([
            'email' => 'nonaktif@example.com',
            'password' => Hash::make('Password123'),
            'status' => 'nonaktif',
        ]);
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'nonaktif@example.com',
            'password' => 'Password123',
        ])->assertForbidden();
    }

    public function test_removed_email_verification_endpoints_return_not_found(): void
    {
        $this->postJson('/api/v1/auth/verify-email', [
            'email' => 'verify@example.com',
            'token' => str_repeat('x', 64),
        ])->assertNotFound();

        $this->postJson('/api/v1/auth/resend-verification', [
            'email' => 'verify@example.com',
        ])->assertNotFound();
    }

    public function test_auth_endpoints_are_rate_limited(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '10.10.10.1'])
                ->postJson('/api/v1/auth/login', [
                    'identifier' => 'ratelimit@example.com',
                    'password' => 'WrongPass1',
                ])->assertUnauthorized();
        }

        $this->withServerVariables(['REMOTE_ADDR' => '10.10.10.1'])
            ->postJson('/api/v1/auth/login', [
                'identifier' => 'ratelimit@example.com',
                'password' => 'WrongPass1',
            ])->assertStatus(429)
            ->assertJsonPath('message', 'Terlalu banyak percobaan login. Silakan coba lagi dalam 1 menit.');

        for ($i = 0; $i < 3; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '10.10.10.2'])
                ->postJson('/api/v1/auth/register', [
                    'nama' => 'Rate Limit',
                    'username' => 'ratelimit'.$i,
                    'email' => 'ratelimit'.$i.'@example.com',
                    'no_hp' => '8123456789'.$i,
                    'password' => 'lemah',
                ])->assertUnprocessable();
        }

        $this->withServerVariables(['REMOTE_ADDR' => '10.10.10.2'])
            ->postJson('/api/v1/auth/register', [
                'nama' => 'Rate Limit',
                'username' => 'ratelimit4',
                'email' => 'ratelimit4@example.com',
                'no_hp' => '81234567894',
                'password' => 'lemah',
            ])->assertStatus(429)
            ->assertJsonPath('message', 'Terlalu banyak percobaan registrasi. Silakan coba lagi dalam 1 menit.');

        for ($i = 0; $i < 20; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '10.10.10.3'])
                ->getJson('/api/v1/auth/check-availability?username=cek'.$i)
                ->assertOk();
        }

        $this->withServerVariables(['REMOTE_ADDR' => '10.10.10.3'])
            ->getJson('/api/v1/auth/check-availability?username=cek21')
            ->assertStatus(429);
    }

    public function test_me_and_logout_endpoints(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();

        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id);

        $this->postJson('/api/v1/auth/logout')->assertOk();
    }

    public function test_forgot_and_reset_password_flow_with_expiry(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'email' => 'reset@example.com',
            'password' => Hash::make('OldPass123'),
        ]);

        $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'reset@example.com',
        ])->assertOk();

        $capturedToken = null;
        Mail::assertSent(ResetPasswordMail::class, function (ResetPasswordMail $mail) use (&$capturedToken) {
            parse_str((string) parse_url($mail->resetUrl, PHP_URL_QUERY), $query);
            $capturedToken = $query['token'] ?? null;

            return $mail->hasTo('reset@example.com') && ! empty($capturedToken);
        });

        // Simulate expired token (>10 min)
        DB::table('password_reset_tokens')
            ->where('email', 'reset@example.com')
            ->update(['created_at' => now()->subMinutes(11)]);

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => 'reset@example.com',
            'token' => $capturedToken,
            'password' => 'NewPass123',
            'password_confirmation' => 'NewPass123',
        ])->assertUnprocessable();

        // Restore valid timestamp
        DB::table('password_reset_tokens')
            ->where('email', 'reset@example.com')
            ->update(['created_at' => now()]);

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => 'reset@example.com',
            'token' => $capturedToken,
            'password' => 'NewPass123',
            'password_confirmation' => 'NewPass123',
        ])->assertOk();

        $this->assertTrue(Hash::check('NewPass123', $user->fresh()->password));
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => 'reset@example.com']);
    }

    public function test_role_middleware_enforces_401_and_403(): void
    {
        Route::middleware(['auth:sanctum', 'role:admin'])->get('/api/v1/_test-admin-only', fn () => response()->json(['ok' => true]));

        $this->getJson('/api/v1/_test-admin-only')->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create(['role' => 'user']));
        $this->getJson('/api/v1/_test-admin-only')->assertForbidden();

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->getJson('/api/v1/_test-admin-only')->assertOk()->assertJson(['ok' => true]);
    }
}
