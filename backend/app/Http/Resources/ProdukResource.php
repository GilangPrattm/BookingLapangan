<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProdukResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nama_produk' => $this->nama_produk,
            'harga' => (float) $this->harga,
            'kategori' => $this->kategori,
            'deskripsi' => $this->deskripsi,
            'foto' => $this->foto ? asset('storage/produk/'.$this->foto) : null,
            'status' => $this->status,
        ];
    }
}
