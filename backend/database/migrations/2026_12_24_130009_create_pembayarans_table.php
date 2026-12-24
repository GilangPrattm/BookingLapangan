<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pembayarans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->enum('tipe', ['DP', 'Pelunasan'])->default('DP');
            $table->string('bukti_pembayaran')->nullable();
            $table->decimal('amount', 12, 2)->default(0);
            $table->string('method', 50);
            $table->enum('status_verifikasi', ['menunggu', 'valid', 'tidak_valid'])->default('menunggu');
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('verified_at')->nullable();
            $table->timestamps();

            $table->index(['booking_id', 'status_verifikasi'], 'idx_pembayarans_booking_status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pembayarans');
    }
};
