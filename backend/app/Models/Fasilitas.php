<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['icon', 'nama', 'deskripsi'])]
class Fasilitas extends Model
{
    protected $table = 'fasilitas';
}
