<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('jadwal_harians', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lapangan_id')->constrained('lapangans')->cascadeOnDelete();
            $table->date('tanggal');
            $table->enum('hari', ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']);
            $table->enum('status_hari', ['tersedia', 'penuh', 'libur'])->default('tersedia');
            $table->timestamps();

            $table->unique(['lapangan_id', 'tanggal'], 'uk_jh_lapangan_tanggal');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('jadwal_harians');
    }
};
