<?php

namespace Tests\Feature;

use App\Mail\OtpVerificationMail;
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

    public function test_register_accepts_any_valid_email_and_sends_otp_without_allowing_role_override(): void
    {
        Mail::fake();

        $response = $this->postJson('/api/v1/auth/register', [
            'nama' => 'Budi Santoso',
            'username' => 'BudiS',
            'email' => 'budi@perusahaan.co.id',
            'no_hp' => '081234567890',
            'pekerjaan' => 'Lainnya',
            'pekerjaan_lain' => 'Teknisi',
            'password' => 'Rahasia1',
            'password_confirmation' => 'Rahasia1',
            'role' => 'admin', // harus diabaikan
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.email', 'budi@perusahaan.co.id');

        $user = User::where('email', 'budi@perusahaan.co.id')->firstOrFail();
        $this->assertSame('user', $user->role);
        $this->assertFalse($user->is_verified);
        $this->assertSame('Teknisi', $user->pekerjaan_lain);
        $this->assertMatchesRegularExpression('/^\d{6}$/', $user->otp_code);

        Mail::assertSent(OtpVerificationMail::class, fn (OtpVerificationMail $mail) => $mail->hasTo('budi@perusahaan.co.id') && $mail->otpCode === $user->otp_code);
    }

    public function test_register_rejects_weak_password(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'nama' => 'Ani',
            'username' => 'ani123',
            'email' => 'ani@example.com',
            'no_hp' => '081234567890',
            'password' => 'lemah',
            'password_confirmation' => 'lemah',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['password']);
    }

    public function test_check_availability_endpoint(): void
    {
        User::factory()->create([
            'username' => 'Terpakai1',
            'email' => 'terpakai@example.com',
        ]);

        $this->getJson('/api/v1/auth/check-availability?username=Terpakai1&email=baru@example.com')
            ->assertOk()
            ->assertJsonPath('data.username_available', false)
            ->assertJsonPath('data.email_available', true);
    }

    public function test_verify_otp_rejects_wrong_and_expired_then_activates_account(): void
    {
        Mail::fake();

        $user = User::factory()->unverified()->create([
            'email' => 'verify@example.com',
            'otp_code' => '123456',
            'otp_expires_at' => now()->subMinute(),
        ]);

        // Expired OTP
        $this->postJson('/api/v1/auth/verify-otp', [
            'email' => 'verify@example.com',
            'otp' => '123456',
        ])->assertUnprocessable();

        // Resend OTP
        $this->postJson('/api/v1/auth/resend-otp', [
            'email' => 'verify@example.com',
        ])->assertOk();

        $user->refresh();
        $this->assertNotNull($user->otp_code);
        Mail::assertSent(OtpVerificationMail::class, fn ($m) => $m->isResend === true);

        // Wrong OTP
        $this->postJson('/api/v1/auth/verify-otp', [
            'email' => 'verify@example.com',
            'otp' => '000000',
        ])->assertUnprocessable();

        // Valid OTP
        $this->postJson('/api/v1/auth/verify-otp', [
            'email' => 'verify@example.com',
            'otp' => $user->otp_code,
        ])->assertOk();

        $user->refresh();
        $this->assertTrue($user->is_verified);
        $this->assertNull($user->otp_code);
        $this->assertNull($user->otp_expires_at);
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
