<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['total_lapangan', 'jam_operasional', 'min_dp_persen'])]
class WebConfig extends Model
{
    protected function casts(): array
    {
        return [
            'total_lapangan' => 'integer',
            'min_dp_persen' => 'integer',
        ];
    }
}
