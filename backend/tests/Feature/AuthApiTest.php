<?php

namespace Tests\Feature;

use App\Mail\EmailVerificationMail;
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

    public function test_register_accepts_any_valid_email_and_sends_verification_link_without_allowing_role_override(): void
    {
        Mail::fake();

        $response = $this->postJson('/api/v1/auth/register', [
            'nama' => 'Budi Santoso',
            'username' => 'BudiS',
            'email' => 'budi@perusahaan.co.id',
            'no_hp' => '081234567890',
            'password' => 'Rahasia1',
            'role' => 'admin', // harus diabaikan
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.email', 'budi@perusahaan.co.id')
            ->assertJsonStructure(['data' => ['email', 'verification_expires_at']]);

        $user = User::where('email', 'budi@perusahaan.co.id')->firstOrFail();
        $this->assertSame('user', $user->role);
        $this->assertFalse($user->is_verified);
        $this->assertNull($user->otp_code);

        $record = DB::table('email_verification_tokens')->where('email', 'budi@perusahaan.co.id')->first();
        $this->assertNotNull($record);

        Mail::assertSent(EmailVerificationMail::class, function (EmailVerificationMail $mail) use ($record) {
            parse_str((string) parse_url($mail->verifyUrl, PHP_URL_QUERY), $query);

            return $mail->hasTo('budi@perusahaan.co.id')
                && str_contains($mail->verifyUrl, '/verifikasi-email?')
                && ($query['email'] ?? null) === 'budi@perusahaan.co.id'
                && ! empty($query['token'])
                && Hash::check((string) $query['token'], $record->token);
        });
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
            'no_hp' => '081234567891',
            'password' => 'Rahasia1',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['username']);

        $this->postJson('/api/v1/auth/register', [
            'nama' => 'Budi Tiga',
            'username' => 'BUDIS',
            'email' => 'ketiga@example.com',
            'no_hp' => '081234567892',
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
            'no_hp' => '081234567890',
            'password' => 'lemah',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['password']);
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

    public function test_verify_email_rejects_wrong_and_expired_link_then_activates_account(): void
    {
        Mail::fake();

        $user = User::factory()->unverified()->create([
            'email' => 'verify@example.com',
        ]);

        $expiredToken = 'expired-token-string-at-least-32-characters-long';
        DB::table('email_verification_tokens')->insert([
            'email' => 'verify@example.com',
            'token' => Hash::make($expiredToken),
            'created_at' => now()->subMinutes(61),
        ]);

        // Expired link rejected
        $this->postJson('/api/v1/auth/verify-email', [
            'email' => 'verify@example.com',
            'token' => $expiredToken,
        ])->assertUnprocessable();

        // Resend verification link
        $this->postJson('/api/v1/auth/resend-verification', [
            'email' => 'verify@example.com',
        ])->assertOk();

        $freshToken = null;
        Mail::assertSent(EmailVerificationMail::class, function (EmailVerificationMail $mail) use (&$freshToken) {
            parse_str((string) parse_url($mail->verifyUrl, PHP_URL_QUERY), $query);
            $freshToken = $query['token'] ?? null;

            return $mail->isResend === true && ! empty($freshToken);
        });

        // Wrong token rejected
        $this->postJson('/api/v1/auth/verify-email', [
            'email' => 'verify@example.com',
            'token' => str_repeat('x', 64),
        ])->assertUnprocessable();

        // Valid verification link activates account
        $this->postJson('/api/v1/auth/verify-email', [
            'email' => 'verify@example.com',
            'token' => $freshToken,
        ])->assertOk()
            ->assertJsonPath('data.user.is_verified', true);

        $user->refresh();
        $this->assertTrue($user->is_verified);
        $this->assertNotNull($user->email_verified_at);
        $this->assertDatabaseMissing('email_verification_tokens', ['email' => 'verify@example.com']);

        // Second click stays safe / idempotent
        $this->postJson('/api/v1/auth/verify-email', [
            'email' => 'verify@example.com',
            'token' => $freshToken,
        ])->assertOk();
    }

    public function test_login_respects_case_sensitive_username_verification_and_status(): void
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

        // Unverified rejected
        User::factory()->unverified()->create([
            'email' => 'unverified@example.com',
            'password' => Hash::make('Password123'),
        ]);
        $this->postJson('/api/v1/auth/login', [
            'identifier' => 'unverified@example.com',
            'password' => 'Password123',
        ])->assertForbidden();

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
