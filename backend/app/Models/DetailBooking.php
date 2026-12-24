<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['booking_id', 'jadwal_waktu_id', 'harga', 'status'])]
class DetailBooking extends Model
{
    protected function casts(): array
    {
        return [
            'harga' => 'decimal:2',
        ];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function jadwalWaktu(): BelongsTo
    {
        return $this->belongsTo(JadwalWaktu::class);
    }

    public function pembatalan(): HasOne
    {
        return $this->hasOne(PembatalanBooking::class);
    }

    public function historyUbahJadwals(): HasMany
    {
        return $this->hasMany(HistoryUbahJadwal::class);
    }
}
