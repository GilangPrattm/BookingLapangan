<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->string('kode_booking', 40)->unique();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('lapangan_id')->constrained('lapangans')->restrictOnDelete();
            $table->enum('tipe_booking', ['manual', 'member', 'reguler'])->default('reguler');
            $table->date('tanggal');
            $table->dateTime('expired_at')->nullable();
            $table->enum('status', ['hold', 'menunggu', 'belum_lunas', 'disetujui', 'selesai', 'ditolak', 'dibatalkan'])->default('menunggu');
            $table->decimal('dp_amount', 12, 2)->default(0);
            $table->decimal('total_amount', 12, 2)->default(0);
            $table->decimal('remaining_amount', 12, 2)->default(0);
            $table->enum('payment_status', ['belum_bayar', 'menunggu_verifikasi', 'dp_bayar', 'lunas', 'dibatalkan'])->default('belum_bayar');
            $table->string('payment_method', 50)->nullable();
            $table->text('alasan_penolakan')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('approved_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'expired_at'], 'idx_bookings_status_expired');
            $table->index(['user_id', 'tanggal'], 'idx_bookings_user_tanggal');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bookings');
    }
};
