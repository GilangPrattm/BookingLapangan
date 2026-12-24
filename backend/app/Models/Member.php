<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'kode_member', 'user_id', 'lapangan_id', 'durasi_bulan', 'tanggal_mulai',
    'tanggal_berakhir', 'bukti_pembayaran', 'method', 'total_bayar', 'status', 'alasan_penolakan',
])]
class Member extends Model
{
    protected function casts(): array
    {
        return [
            'tanggal_mulai' => 'date',
            'tanggal_berakhir' => 'date',
            'total_bayar' => 'decimal:2',
            'durasi_bulan' => 'integer',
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

    public function memberJadwals(): HasMany
    {
        return $this->hasMany(MemberJadwal::class);
    }

    public function historyUbahJadwals(): HasMany
    {
        return $this->hasMany(HistoryUbahJadwal::class);
    }
}
