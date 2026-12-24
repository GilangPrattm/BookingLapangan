<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['lapangan_id', 'jam_mulai', 'jam_selesai'])]
class JadwalWaktu extends Model
{
    public function lapangan(): BelongsTo
    {
        return $this->belongsTo(Lapangan::class);
    }

    public function jadwalDetails(): HasMany
    {
        return $this->hasMany(JadwalDetail::class);
    }

    public function detailBookings(): HasMany
    {
        return $this->hasMany(DetailBooking::class);
    }
}
