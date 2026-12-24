<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'detail_booking_id', 'member_jadwal_id', 'user_id', 'nama_lapangan', 'tanggal_main',
    'jam_main', 'nama_pengaju', 'bank_ewallet', 'nomor_rekening', 'atas_nama',
    'jumlah_refund', 'status', 'bukti_refund', 'keterangan', 'requested_at',
    'processed_at', 'processed_by',
])]
class PembatalanBooking extends Model
{
    protected function casts(): array
    {
        return [
            'tanggal_main' => 'date',
            'jumlah_refund' => 'decimal:2',
            'requested_at' => 'datetime',
            'processed_at' => 'datetime',
        ];
    }

    public function detailBooking(): BelongsTo
    {
        return $this->belongsTo(DetailBooking::class);
    }

    public function memberJadwal(): BelongsTo
    {
        return $this->belongsTo(MemberJadwal::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function processor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'processed_by');
    }
}
