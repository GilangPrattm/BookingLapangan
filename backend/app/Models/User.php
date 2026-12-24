<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['nama', 'username', 'email', 'password', 'no_hp', 'foto_profil', 'pekerjaan', 'pekerjaan_lain'])]
#[Hidden(['password', 'remember_token', 'otp_code'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'otp_expires_at' => 'datetime',
            'last_login_at' => 'datetime',
            'is_verified' => 'boolean',
            'password' => 'hashed',
        ];
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function members(): HasMany
    {
        return $this->hasMany(Member::class);
    }

    public function pembatalanBookings(): HasMany
    {
        return $this->hasMany(PembatalanBooking::class);
    }

    public function historyUbahJadwals(): HasMany
    {
        return $this->hasMany(HistoryUbahJadwal::class);
    }

    public function sarans(): HasMany
    {
        return $this->hasMany(Saran::class);
    }

    public function pengeluarans(): HasMany
    {
        return $this->hasMany(Pengeluaran::class, 'input_by');
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function activeMember(): ?Member
    {
        return $this->members()
            ->where('status', 'aktif')
            ->whereDate('tanggal_berakhir', '>=', now()->toDateString())
            ->latest('id')
            ->first();
    }
}
