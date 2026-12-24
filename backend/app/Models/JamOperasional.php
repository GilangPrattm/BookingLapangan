<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['hari', 'jam_buka', 'jam_tutup'])]
class JamOperasional extends Model
{
}
