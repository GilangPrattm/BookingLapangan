<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TestimoniResource extends JsonResource
{
    private const ROLE_MAP = [
        'fasilitas' => 'Member',
        'pelayanan' => 'Pelanggan',
        'booking' => 'User App',
        'harga' => 'Member',
        'lainnya' => 'Pengunjung',
    ];

    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nama' => $this->is_anonim ? 'Pengguna' : $this->nama,
            'peran' => self::ROLE_MAP[$this->kategori] ?? 'Pelanggan',
            'kategori' => $this->kategori,
            'rating' => (int) $this->rating,
            'pesan' => $this->pesan,
            'is_anonim' => (bool) $this->is_anonim,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
