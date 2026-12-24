<?php

use App\Http\Controllers\Api\V1\Admin\AdminBookingController;
use App\Http\Controllers\Api\V1\Admin\AdminDashboardController;
use App\Http\Controllers\Api\V1\Admin\AdminJadwalController;
use App\Http\Controllers\Api\V1\Admin\AdminKeuanganController;
use App\Http\Controllers\Api\V1\Admin\AdminLapanganController;
use App\Http\Controllers\Api\V1\Admin\AdminMemberController;
use App\Http\Controllers\Api\V1\Admin\AdminPembatalanController;
use App\Http\Controllers\Api\V1\Admin\AdminPembayaranController;
use App\Http\Controllers\Api\V1\Admin\AdminProdukController;
use App\Http\Controllers\Api\V1\Admin\AdminSystemController;
use App\Http\Controllers\Api\V1\Auth\AuthController;
use App\Http\Controllers\Api\V1\Public\PublicController;
use App\Http\Controllers\Api\V1\Public\SaranController;
use App\Http\Controllers\Api\V1\User\BookingHoldController;
use App\Http\Controllers\Api\V1\User\HistoryController;
use App\Http\Controllers\Api\V1\User\MemberController;
use App\Http\Controllers\Api\V1\User\PrivateFileController;
use App\Http\Controllers\Api\V1\User\ProfileController;
use App\Http\Controllers\Api\V1\User\UserDashboardController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // --- Publik ---
    Route::prefix('public')->group(function () {
        Route::get('/home', [PublicController::class, 'home']);
    });

    Route::get('/lapangan', [PublicController::class, 'lapanganIndex']);
    Route::get('/lapangan/{id}', [PublicController::class, 'lapanganShow'])->whereNumber('id');
    Route::get('/lapangan/{id}/slots', [PublicController::class, 'lapanganSlots'])->whereNumber('id');
    Route::get('/produk', [PublicController::class, 'produkIndex']);
    Route::get('/testimoni', [PublicController::class, 'testimoniIndex']);
    Route::get('/faq', [PublicController::class, 'faqIndex']);

    // --- Autentikasi ---
    Route::prefix('auth')->group(function () {
        Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:auth-register');
        Route::get('/check-availability', [AuthController::class, 'checkAvailability'])->middleware('throttle:auth-availability');
        Route::post('/verify-email', [AuthController::class, 'verifyEmail'])->middleware('throttle:auth-otp');
        Route::post('/resend-verification', [AuthController::class, 'resendVerification'])->middleware('throttle:auth-otp');
        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:auth-login');
        Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:auth-reset');
        Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:auth-reset');

        Route::middleware('auth:sanctum')->group(function () {
            Route::post('/logout', [AuthController::class, 'logout']);
            Route::get('/me', [AuthController::class, 'me']);
        });
    });

    // --- Area Pengguna Login (User / Member / Admin) ---
    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/saran', [SaranController::class, 'store']);

        // Dashboard, Profil & Riwayat
        Route::prefix('me')->group(function () {
            Route::get('/dashboard', [UserDashboardController::class, 'show']);
            Route::put('/profile', [ProfileController::class, 'update']);
            Route::post('/profile/photo', [ProfileController::class, 'uploadPhoto']);

            Route::get('/bookings', [HistoryController::class, 'regularBookings']);
            Route::get('/bookings/{id}', [HistoryController::class, 'regularBookingDetail'])->whereNumber('id');
            Route::post('/bookings/sessions/{detailId}/reschedule', [HistoryController::class, 'rescheduleRegular'])->whereNumber('detailId');
            Route::post('/bookings/sessions/{detailId}/cancel-request', [HistoryController::class, 'cancelRegular'])->whereNumber('detailId');

            Route::get('/members', [HistoryController::class, 'members']);
            Route::get('/members/{id}', [HistoryController::class, 'memberDetail'])->whereNumber('id');
            Route::post('/members/sessions/{memberJadwalId}/reschedule', [HistoryController::class, 'rescheduleMember'])->whereNumber('memberJadwalId');
        });

        // Booking Reguler (hold per klik 7 menit + checkout + pembayaran)
        Route::prefix('bookings')->group(function () {
            Route::post('/slots/hold', [BookingHoldController::class, 'holdSlot']);
            Route::post('/slots/unhold', [BookingHoldController::class, 'unholdSlot']);
            Route::post('/checkout', [BookingHoldController::class, 'checkout']);
            Route::get('/active-hold', [BookingHoldController::class, 'activeHold']);
            Route::post('/hold/cancel', [BookingHoldController::class, 'cancelHold']);
            Route::post('/hold/payment', [BookingHoldController::class, 'submitPayment']);
        });

        // Membership (hold per klik 10 menit, 1 slot/minggu ISO, lintas bulan)
        Route::prefix('members')->group(function () {
            Route::get('/status', [MemberController::class, 'status']);
            Route::post('/slots/hold', [MemberController::class, 'holdSlot']);
            Route::post('/slots/unhold', [MemberController::class, 'unholdSlot']);
            Route::post('/hold/reset', [MemberController::class, 'resetHold']);
            Route::post('/', [MemberController::class, 'store']);
        });

        // File Privat Terotorisasi (Owner / Admin)
        Route::get('/files/{type}/{filename}', [PrivateFileController::class, 'show'])
            ->where('filename', '[^/]+');

        // --- Panel Admin (wajib role:admin) ---
        Route::prefix('admin')->middleware('role:admin')->group(function () {
            Route::get('/dashboard', [AdminDashboardController::class, 'show']);

            // Master Lapangan
            Route::get('/lapangan', [AdminLapanganController::class, 'index']);
            Route::post('/lapangan', [AdminLapanganController::class, 'store']);
            Route::get('/lapangan/{id}', [AdminLapanganController::class, 'show'])->whereNumber('id');
            Route::put('/lapangan/{id}', [AdminLapanganController::class, 'update'])->whereNumber('id');
            Route::post('/lapangan/{id}', [AdminLapanganController::class, 'update'])->whereNumber('id');
            Route::delete('/lapangan/{id}', [AdminLapanganController::class, 'destroy'])->whereNumber('id');

            // Master Produk
            Route::get('/produk', [AdminProdukController::class, 'index']);
            Route::post('/produk', [AdminProdukController::class, 'store']);
            Route::put('/produk/{id}', [AdminProdukController::class, 'update'])->whereNumber('id');
            Route::post('/produk/{id}', [AdminProdukController::class, 'update'])->whereNumber('id');
            Route::delete('/produk/{id}', [AdminProdukController::class, 'destroy'])->whereNumber('id');

            // Jam Operasional & Jadwal
            Route::get('/jam-operasional', [AdminJadwalController::class, 'jamOperasionalIndex']);
            Route::put('/jam-operasional', [AdminJadwalController::class, 'jamOperasionalUpdate']);
            Route::get('/jadwal/waktu', [AdminJadwalController::class, 'jadwalWaktuIndex']);
            Route::get('/jadwal/harian', [AdminJadwalController::class, 'jadwalHarianIndex']);
            Route::get('/jadwal/slots', [AdminJadwalController::class, 'slots']);
            Route::patch('/jadwal/slots/{detailId}/status', [AdminJadwalController::class, 'updateSlotStatus'])->whereNumber('detailId');
            Route::post('/jadwal/sync', [AdminJadwalController::class, 'sync']);
            Route::get('/jadwal/sync-logs', [AdminJadwalController::class, 'syncLogs']);

            // Booking, Walk-In, Reschedule & Invoice
            Route::get('/bookings', [AdminBookingController::class, 'index']);
            Route::post('/bookings/walk-in', [AdminBookingController::class, 'walkIn']);
            Route::get('/bookings/{id}', [AdminBookingController::class, 'show'])->whereNumber('id');
            Route::put('/bookings/{id}', [AdminBookingController::class, 'update'])->whereNumber('id');
            Route::post('/bookings/{id}/reschedule', [AdminBookingController::class, 'reschedule'])->whereNumber('id');
            Route::get('/bookings/{id}/invoice', [AdminBookingController::class, 'invoice'])->whereNumber('id');
            Route::post('/bookings/{id}/settle', [AdminPembayaranController::class, 'settleBooking'])->whereNumber('id');

            // Validasi Pembayaran
            Route::get('/pembayaran', [AdminPembayaranController::class, 'index']);
            Route::post('/pembayaran/{id}/validate', [AdminPembayaranController::class, 'validatePayment'])->whereNumber('id');

            // Pembatalan & Refund
            Route::get('/pembatalan', [AdminPembatalanController::class, 'index']);
            Route::post('/pembatalan/{id}/approve', [AdminPembatalanController::class, 'approve'])->whereNumber('id');
            Route::post('/pembatalan/{id}/reject', [AdminPembatalanController::class, 'reject'])->whereNumber('id');
            Route::delete('/pembatalan/{id}', [AdminPembatalanController::class, 'destroy'])->whereNumber('id');

            // Membership & Jadwal Member
            Route::get('/members', [AdminMemberController::class, 'index']);
            Route::post('/members', [AdminMemberController::class, 'store']);
            Route::post('/members/{id}/validate', [AdminMemberController::class, 'validateMember'])->whereNumber('id');
            Route::post('/members/{id}/reject', [AdminMemberController::class, 'rejectMember'])->whereNumber('id');
            Route::get('/member-jadwals', [AdminMemberController::class, 'jadwalIndex']);
            Route::post('/member-jadwals', [AdminMemberController::class, 'jadwalStore']);

            // Keuangan & Pengeluaran (auto-sync)
            Route::get('/keuangan', [AdminKeuanganController::class, 'keuanganIndex']);
            Route::put('/keuangan/{id}', [AdminKeuanganController::class, 'keuanganUpdate'])->whereNumber('id');
            Route::get('/pengeluaran', [AdminKeuanganController::class, 'pengeluaranIndex']);
            Route::post('/pengeluaran', [AdminKeuanganController::class, 'pengeluaranStore']);
            Route::put('/pengeluaran/{id}', [AdminKeuanganController::class, 'pengeluaranUpdate'])->whereNumber('id');
            Route::delete('/pengeluaran/{id}', [AdminKeuanganController::class, 'pengeluaranDestroy'])->whereNumber('id');

            // Saran, Pengguna, Admin & Settings
            Route::get('/saran', [AdminSystemController::class, 'saranIndex']);
            Route::delete('/saran/{id}', [AdminSystemController::class, 'saranDestroy'])->whereNumber('id');

            Route::get('/users', [AdminSystemController::class, 'usersIndex']);
            Route::delete('/users/{id}', [AdminSystemController::class, 'usersDestroy'])->whereNumber('id');

            Route::get('/admins', [AdminSystemController::class, 'adminsIndex']);
            Route::post('/admins', [AdminSystemController::class, 'adminsStore']);
            Route::put('/admins/{id}', [AdminSystemController::class, 'adminsUpdate'])->whereNumber('id');
            Route::delete('/admins/{id}', [AdminSystemController::class, 'adminsDestroy'])->whereNumber('id');

            Route::prefix('settings')->group(function () {
                Route::get('/web-config', [AdminSystemController::class, 'webConfigShow']);
                Route::put('/web-config', [AdminSystemController::class, 'webConfigUpdate']);

                Route::get('/fasilitas', [AdminSystemController::class, 'fasilitasIndex']);
                Route::post('/fasilitas', [AdminSystemController::class, 'fasilitasStore']);
                Route::put('/fasilitas/{id}', [AdminSystemController::class, 'fasilitasUpdate'])->whereNumber('id');
                Route::delete('/fasilitas/{id}', [AdminSystemController::class, 'fasilitasDestroy'])->whereNumber('id');

                Route::get('/faq', [AdminSystemController::class, 'faqIndex']);
                Route::post('/faq', [AdminSystemController::class, 'faqStore']);
                Route::put('/faq/{id}', [AdminSystemController::class, 'faqUpdate'])->whereNumber('id');
                Route::delete('/faq/{id}', [AdminSystemController::class, 'faqDestroy'])->whereNumber('id');
            });
        });
    });
});
