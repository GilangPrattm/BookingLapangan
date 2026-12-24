<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'kode_booking', 'user_id', 'lapangan_id', 'tipe_booking', 'tanggal',
    'expired_at', 'status', 'dp_amount', 'total_amount', 'remaining_amount',
    'payment_status', 'payment_method', 'alasan_penolakan', 'approved_by', 'approved_at',
])]
class Booking extends Model
{
    protected function casts(): array
    {
        return [
            'tanggal' => 'date',
            'expired_at' => 'datetime',
            'approved_at' => 'datetime',
            'dp_amount' => 'decimal:2',
            'total_amount' => 'decimal:2',
            'remaining_amount' => 'decimal:2',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function lapangan(): BelongsTo
    {
        return $this->belongsTo(Lapangan::class);
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function details(): HasMany
    {
        return $this->hasMany(DetailBooking::class);
    }

    public function bookingProduks(): HasMany
    {
        return $this->hasMany(BookingProduk::class);
    }

    public function pembayarans(): HasMany
    {
        return $this->hasMany(Pembayaran::class);
    }

    public function jadwalDetails(): HasMany
    {
        return $this->hasMany(JadwalDetail::class);
    }

    public function keuangans(): HasMany
    {
        return $this->hasMany(Keuangan::class);
    }
}
