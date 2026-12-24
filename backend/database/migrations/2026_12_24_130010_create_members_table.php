<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('members', function (Blueprint $table) {
            $table->id();
            $table->string('kode_member', 30)->unique();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('lapangan_id')->constrained('lapangans')->restrictOnDelete();
            $table->unsignedTinyInteger('durasi_bulan');
            $table->date('tanggal_mulai');
            $table->date('tanggal_berakhir');
            $table->string('bukti_pembayaran')->nullable();
            $table->enum('method', ['qris', 'bank_transfer', 'tunai']);
            $table->decimal('total_bayar', 12, 2)->default(0);
            $table->enum('status', ['pending', 'aktif', 'nonaktif', 'ditolak'])->default('pending');
            $table->text('alasan_penolakan')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status'], 'idx_members_user_status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('members');
    }
};
