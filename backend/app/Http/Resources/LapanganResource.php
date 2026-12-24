<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LapanganResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nama_lapangan' => $this->nama_lapangan,
            'tipe' => $this->tipe,
            'harga_per_jam' => (float) $this->harga_per_jam,
            'harga_per_jam_member' => (float) $this->harga_per_jam_member,
            'deskripsi' => $this->deskripsi,
            'foto' => $this->foto ? asset('storage/lapangan/'.$this->foto) : null,
            'status' => $this->status,
        ];
    }
}
