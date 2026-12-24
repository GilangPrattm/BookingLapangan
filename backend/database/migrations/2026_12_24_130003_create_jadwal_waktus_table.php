<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('jadwal_waktus', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lapangan_id')->constrained('lapangans')->cascadeOnDelete();
            $table->time('jam_mulai');
            $table->time('jam_selesai');
            $table->timestamps();

            $table->unique(['lapangan_id', 'jam_mulai', 'jam_selesai'], 'uk_jw_lapangan_jam');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('jadwal_waktus');
    }
};
