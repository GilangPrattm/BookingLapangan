<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['waktu_sinkron', 'jumlah_lapangan', 'jumlah_jadwal_harian', 'jumlah_jadwal_waktu', 'pesan'])]
class LogSinkronisasi extends Model
{
    protected function casts(): array
    {
        return [
            'waktu_sinkron' => 'datetime',
            'jumlah_lapangan' => 'integer',
            'jumlah_jadwal_harian' => 'integer',
            'jumlah_jadwal_waktu' => 'integer',
        ];
    }
}
