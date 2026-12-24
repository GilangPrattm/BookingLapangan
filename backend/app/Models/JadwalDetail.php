<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['jadwal_harian_id', 'jadwal_waktu_id', 'status', 'booking_id', 'member_jadwal_id'])]
class JadwalDetail extends Model
{
    public function jadwalHarian(): BelongsTo
    {
        return $this->belongsTo(JadwalHarian::class);
    }

    public function jadwalWaktu(): BelongsTo
    {
        return $this->belongsTo(JadwalWaktu::class);
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function memberJadwal(): BelongsTo
    {
        return $this->belongsTo(MemberJadwal::class);
    }
}
