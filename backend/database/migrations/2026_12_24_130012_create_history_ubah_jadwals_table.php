<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('history_ubah_jadwals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('detail_booking_id')->nullable()->constrained('detail_bookings')->cascadeOnDelete();
            $table->foreignId('member_id')->nullable()->constrained('members')->cascadeOnDelete();
            $table->enum('tipe', ['reguler', 'member']);
            $table->date('tanggal_lama');
            $table->string('jam_lama', 50);
            $table->date('tanggal_baru');
            $table->string('jam_baru', 50);
            $table->foreignId('lapangan_id')->constrained('lapangans')->restrictOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('waktu_ubah')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('history_ubah_jadwals');
    }
};
