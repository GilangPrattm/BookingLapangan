<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sarans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('nama', 150);
            $table->string('email', 200);
            $table->string('kategori', 50);
            $table->unsignedTinyInteger('rating');
            $table->text('pesan');
            $table->boolean('is_anonim')->default(false);
            $table->timestamps();
        });

        Schema::create('fasilitas', function (Blueprint $table) {
            $table->id();
            $table->string('icon', 50);
            $table->string('nama', 100);
            $table->string('deskripsi', 255);
            $table->timestamps();
        });

        Schema::create('faqs', function (Blueprint $table) {
            $table->id();
            $table->text('pertanyaan');
            $table->text('jawaban');
            $table->timestamps();
        });

        Schema::create('web_configs', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('total_lapangan')->default(4);
            $table->string('jam_operasional', 50)->default('07-23');
            $table->unsignedTinyInteger('min_dp_persen')->default(50);
            $table->timestamps();
        });

        Schema::create('log_sinkronisasis', function (Blueprint $table) {
            $table->id();
            $table->dateTime('waktu_sinkron');
            $table->unsignedInteger('jumlah_lapangan')->default(0);
            $table->unsignedInteger('jumlah_jadwal_harian')->default(0);
            $table->unsignedInteger('jumlah_jadwal_waktu')->default(0);
            $table->text('pesan')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('log_sinkronisasis');
        Schema::dropIfExists('web_configs');
        Schema::dropIfExists('faqs');
        Schema::dropIfExists('fasilitas');
        Schema::dropIfExists('sarans');
    }
};
