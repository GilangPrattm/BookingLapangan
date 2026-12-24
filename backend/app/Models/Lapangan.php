<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['nama_lapangan', 'tipe', 'harga_per_jam', 'harga_per_jam_member', 'deskripsi', 'foto', 'status'])]
class Lapangan extends Model
{
    protected function casts(): array
    {
        return [
            'harga_per_jam' => 'decimal:2',
            'harga_per_jam_member' => 'decimal:2',
        ];
    }

    public function jadwalWaktus(): HasMany
    {
        return $this->hasMany(JadwalWaktu::class);
    }

    public function jadwalHarians(): HasMany
    {
        return $this->hasMany(JadwalHarian::class);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function members(): HasMany
    {
        return $this->hasMany(Member::class);
    }

    public function memberJadwals(): HasMany
    {
        return $this->hasMany(MemberJadwal::class);
    }
}
