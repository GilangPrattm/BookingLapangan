<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $activeMember = $this->activeMember();

        return [
            'id' => $this->id,
            'nama' => $this->nama,
            'username' => $this->username,
            'email' => $this->email,
            'no_hp' => $this->no_hp,
            'foto_profil' => $this->foto_profil ? asset('storage/profiles/'.$this->foto_profil) : null,
            'pekerjaan' => $this->pekerjaan,
            'pekerjaan_lain' => $this->pekerjaan_lain,
            'role' => $this->role,
            'status' => $this->status,
            'is_verified' => (bool) $this->is_verified,
            'is_member_active' => $activeMember !== null,
            'active_member' => $activeMember ? [
                'id' => $activeMember->id,
                'kode_member' => $activeMember->kode_member,
                'lapangan_id' => $activeMember->lapangan_id,
                'durasi_bulan' => $activeMember->durasi_bulan,
                'tanggal_mulai' => $activeMember->tanggal_mulai?->toDateString(),
                'tanggal_berakhir' => $activeMember->tanggal_berakhir?->toDateString(),
                'status' => $activeMember->status,
            ] : null,
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
