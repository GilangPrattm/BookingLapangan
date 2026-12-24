<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('jadwal_details', function (Blueprint $table) {
            $table->id();
            $table->foreignId('jadwal_harian_id')->constrained('jadwal_harians')->cascadeOnDelete();
            $table->foreignId('jadwal_waktu_id')->constrained('jadwal_waktus')->cascadeOnDelete();
            $table->enum('status', ['tersedia', 'hold', 'dibooking'])->default('tersedia');
            $table->foreignId('booking_id')->nullable()->constrained('bookings')->nullOnDelete();
            $table->unsignedBigInteger('member_jadwal_id')->nullable();
            $table->timestamps();

            $table->unique(['jadwal_harian_id', 'jadwal_waktu_id'], 'uk_jd_harian_waktu');
            $table->index('status', 'idx_jd_status');
        });

        Schema::create('member_jadwals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained('members')->cascadeOnDelete();
            $table->foreignId('lapangan_id')->constrained('lapangans')->restrictOnDelete();
            $table->date('tanggal_booking');
            $table->time('jam_mulai');
            $table->time('jam_selesai');
            $table->decimal('harga_per_jam_member', 12, 2)->default(0);
            $table->foreignId('jadwal_detail_id')->nullable()->constrained('jadwal_details')->nullOnDelete();
            $table->enum('status', ['pending', 'aktif', 'nonaktif'])->default('pending');
            $table->timestamps();

            $table->index(['member_id', 'tanggal_booking'], 'idx_mj_member_tanggal');
        });

        Schema::table('jadwal_details', function (Blueprint $table) {
            $table->foreign('member_jadwal_id', 'fk_jd_member_jadwal')
                ->references('id')
                ->on('member_jadwals')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('jadwal_details', function (Blueprint $table) {
            $table->dropForeign('fk_jd_member_jadwal');
        });
        Schema::dropIfExists('member_jadwals');
        Schema::dropIfExists('jadwal_details');
    }
};
