<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('keuangans', function (Blueprint $table) {
            $table->id();
            $table->date('tanggal');
            $table->enum('jenis', ['pemasukan', 'pengeluaran']);
            $table->string('kategori', 100);
            $table->text('keterangan')->nullable();
            $table->decimal('jumlah', 14, 2);
            $table->enum('sumber', ['DP', 'Pelunasan', 'Pengeluaran', 'Lainnya'])->nullable();
            $table->foreignId('booking_id')->nullable()->constrained('bookings')->nullOnDelete();
            $table->foreignId('pembayaran_id')->nullable()->unique()->constrained('pembayarans')->nullOnDelete();
            $table->foreignId('pengeluaran_id')->nullable()->unique()->constrained('pengeluarans')->cascadeOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['tanggal', 'jenis'], 'idx_keuangans_tanggal_jenis');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('keuangans');
    }
};
