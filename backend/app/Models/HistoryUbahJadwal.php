<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'detail_booking_id', 'member_id', 'tipe', 'tanggal_lama', 'jam_lama',
    'tanggal_baru', 'jam_baru', 'lapangan_id', 'user_id', 'waktu_ubah',
])]
class HistoryUbahJadwal extends Model
{
    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'tanggal_lama' => 'date',
            'tanggal_baru' => 'date',
            'waktu_ubah' => 'datetime',
        ];
    }

    public function detailBooking(): BelongsTo
    {
        return $this->belongsTo(DetailBooking::class);
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function lapangan(): BelongsTo
    {
        return $this->belongsTo(Lapangan::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
