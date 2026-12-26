<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Resources\UserResource;
use App\Mail\ResetPasswordMail;
use App\Models\User;
use App\Support\ApiResponse;
use Carbon\Carbon;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    use ApiResponse;

    public function register(RegisterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        try {
            $user = DB::transaction(function () use ($validated): User {
                $username = trim($validated['username']);
                $email = strtolower(trim($validated['email']));

                if (User::whereRaw('LOWER(username) = ?', [strtolower($username)])->exists()) {
                    throw ValidationException::withMessages([
                        'username' => ['Username sudah terpakai. Silakan pilih username lain.'],
                    ]);
                }

                if (User::whereRaw('LOWER(email) = ?', [$email])->exists()) {
                    throw ValidationException::withMessages([
                        'email' => ['Email sudah terdaftar.'],
                    ]);
                }

                $user = new User();
                $user->nama = trim($validated['nama']);
                $user->username = $username;
                $user->email = $email;
                $user->no_hp = $validated['no_hp'];
                $user->password = $validated['password']; // cast 'hashed' otomatis meng-hash
                $user->role = 'user';
                $user->status = 'aktif';
                $user->is_verified = true;
                $user->email_verified_at = now();
                $user->otp_code = null;
                $user->otp_expires_at = null;
                $user->last_login_at = now();
                $user->save();

                return $user;
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages([
                'username' => ['Username atau email sudah terdaftar. Silakan gunakan data lain.'],
            ]);
        }

        // Registrasi langsung membuat sesi login aktif (tanpa verifikasi email).
        Auth::guard('web')->login($user);

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return $this->successResponse(
            new UserResource($user),
            'Registrasi berhasil! Anda otomatis masuk.',
            201
        );
    }

    public function checkAvailability(Request $request): JsonResponse
    {
        $result = [];

        if ($request->filled('username')) {
            $username = trim((string) $request->query('username'));
            $exists = User::whereRaw('LOWER(username) = ?', [strtolower($username)])->exists();
            $result['username_available'] = ! $exists;
        }

        if ($request->filled('email')) {
            $email = strtolower(trim((string) $request->query('email')));
            $exists = User::whereRaw('LOWER(email) = ?', [$email])->exists();
            $result['email_available'] = ! $exists;
        }

        return $this->successResponse($result, 'Pengecekan ketersediaan selesai.');
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $identifier = trim($request->validated('identifier'));
        $password = $request->validated('password');
        $isEmail = str_contains($identifier, '@');

        $user = $isEmail
            ? User::where('email', strtolower($identifier))->first()
            : User::where('username', $identifier)->first();

        // Username dicek case-sensitive sesuai aturan proyek lama
        if (! $user || (! $isEmail && $user->username !== $identifier)) {
            return $this->errorResponse('Email/username atau password salah.', 401);
        }

        if (! $user->password || ! Hash::check($password, $user->password)) {
            return $this->errorResponse('Email/username atau password salah.', 401);
        }

        if ($user->status !== 'aktif') {
            return $this->errorResponse('Akun Anda tidak aktif. Silakan hubungi admin.', 403);
        }

        Auth::guard('web')->login($user);

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        $user->last_login_at = now();
        $user->save();

        return $this->successResponse(
            new UserResource($user),
            'Login berhasil.'
        );
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return $this->successResponse(null, 'Logout berhasil.');
    }

    public function me(Request $request): JsonResponse
    {
        return $this->successResponse(
            new UserResource($request->user()),
            'Berhasil memuat profil pengguna.'
        );
    }

    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        $email = strtolower(trim($request->validated('email')));
        $user = User::where('email', $email)->first();

        if (! $user) {
            return $this->errorResponse('Email tidak terdaftar.', 404);
        }

        $plainToken = Str::random(64);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $user->email],
            [
                'token' => Hash::make($plainToken),
                'created_at' => now(),
            ]
        );

        $frontendUrl = rtrim((string) config('app.frontend_url'), '/');
        $resetUrl = $frontendUrl.'/reset-password?token='.urlencode($plainToken).'&email='.urlencode($user->email);

        Mail::to($user->email)->send(new ResetPasswordMail($user->nama, $resetUrl));

        return $this->successResponse(null, 'Link reset password telah dikirim ke email Anda.');
    }

    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        $email = strtolower(trim($request->validated('email')));
        $plainToken = $request->validated('token');

        $record = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (! $record) {
            return $this->errorResponse('Token reset password tidak ditemukan atau sudah digunakan.', 422);
        }

        $expiresAt = Carbon::parse($record->created_at)->addMinutes(10);
        if ($expiresAt->isPast() || ! Hash::check($plainToken, $record->token)) {
            return $this->errorResponse('Token reset password tidak valid atau sudah kadaluarsa (10 menit).', 422);
        }

        $user = User::where('email', $email)->first();
        if (! $user) {
            return $this->errorResponse('Akun tidak ditemukan.', 404);
        }

        $user->password = $request->validated('password');
        $user->save();

        DB::table('password_reset_tokens')->where('email', $email)->delete();

        return $this->successResponse(null, 'Password berhasil diperbarui. Silakan login dengan password baru.');
    }
}
