<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pembatalan_bookings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('detail_booking_id')->nullable()->constrained('detail_bookings')->nullOnDelete();
            $table->foreignId('member_jadwal_id')->nullable()->constrained('member_jadwals')->nullOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('nama_lapangan', 150);
            $table->date('tanggal_main');
            $table->string('jam_main', 50);
            $table->string('nama_pengaju', 150);
            $table->string('bank_ewallet', 50);
            $table->string('nomor_rekening', 50);
            $table->string('atas_nama', 150);
            $table->decimal('jumlah_refund', 12, 2)->default(0);
            $table->enum('status', ['pending', 'approved', 'rejected'])->default('pending');
            $table->string('bukti_refund')->nullable();
            $table->text('keterangan')->nullable();
            $table->dateTime('requested_at')->useCurrent();
            $table->dateTime('processed_at')->nullable();
            $table->foreignId('processed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['status', 'requested_at'], 'idx_pembatalan_status_req');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pembatalan_bookings');
    }
};
