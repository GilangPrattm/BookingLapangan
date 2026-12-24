<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class WebConfigResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'total_lapangan' => (int) $this->total_lapangan,
            'jam_operasional' => $this->jam_operasional,
            'min_dp_persen' => (int) $this->min_dp_persen,
        ];
    }
}
