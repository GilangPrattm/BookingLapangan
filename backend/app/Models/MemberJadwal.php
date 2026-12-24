<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'member_id', 'lapangan_id', 'tanggal_booking', 'jam_mulai', 'jam_selesai',
    'harga_per_jam_member', 'jadwal_detail_id', 'status',
])]
class MemberJadwal extends Model
{
    protected function casts(): array
    {
        return [
            'tanggal_booking' => 'date',
            'harga_per_jam_member' => 'decimal:2',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function lapangan(): BelongsTo
    {
        return $this->belongsTo(Lapangan::class);
    }

    public function jadwalDetail(): BelongsTo
    {
        return $this->belongsTo(JadwalDetail::class);
    }
}
