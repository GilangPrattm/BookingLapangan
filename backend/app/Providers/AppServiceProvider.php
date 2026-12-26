<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        $tooManyLogin = function () {
            return response()->json([
                'message' => 'Terlalu banyak percobaan login. Silakan coba lagi dalam 1 menit.',
            ], 429);
        };

        RateLimiter::for('auth-login', function (Request $request) use ($tooManyLogin) {
            $key = strtolower(trim((string) $request->input('identifier', '')));

            return [
                Limit::perMinute(5)->by($key.'|'.$request->ip())->response($tooManyLogin),
                Limit::perMinute(15)->by('login-ip:'.$request->ip())->response($tooManyLogin),
            ];
        });

        RateLimiter::for('auth-register', function (Request $request) {
            return Limit::perMinute(3)->by($request->ip())->response(function () {
                return response()->json([
                    'message' => 'Terlalu banyak percobaan registrasi. Silakan coba lagi dalam 1 menit.',
                ], 429);
            });
        });

        RateLimiter::for('auth-reset', function (Request $request) {
            $email = strtolower(trim((string) $request->input('email', '')));
            $response = function () {
                return response()->json([
                    'message' => 'Terlalu banyak permintaan reset password. Silakan coba lagi dalam 1 menit.',
                ], 429);
            };

            return [
                Limit::perMinute(3)->by($email.'|'.$request->ip())->response($response),
                Limit::perMinute(10)->by('reset-ip:'.$request->ip())->response($response),
            ];
        });

        RateLimiter::for('auth-availability', function (Request $request) {
            return Limit::perMinute(20)->by($request->ip())->response(function () {
                return response()->json([
                    'message' => 'Terlalu banyak pengecekan ketersediaan. Silakan tunggu sebentar.',
                ], 429);
            });
        });
    }
}
