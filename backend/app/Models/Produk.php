<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['nama_produk', 'harga', 'kategori', 'deskripsi', 'foto', 'status'])]
class Produk extends Model
{
    protected function casts(): array
    {
        return [
            'harga' => 'decimal:2',
        ];
    }

    public function bookingProduks(): HasMany
    {
        return $this->hasMany(BookingProduk::class);
    }
}
