<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('nama', 150);
            $table->string('username', 100)->unique();
            $table->string('email', 200)->unique();
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password')->nullable(); // nullable untuk kesiapan Google Login di tahap lanjutan
            $table->string('no_hp', 25)->nullable();
            $table->string('foto_profil')->nullable();
            $table->string('pekerjaan', 100)->nullable();
            $table->string('pekerjaan_lain', 150)->nullable();
            $table->string('otp_code', 10)->nullable();
            $table->dateTime('otp_expires_at')->nullable();
            $table->boolean('is_verified')->default(false);
            $table->enum('role', ['admin', 'member', 'user'])->default('user');
            $table->enum('status', ['aktif', 'nonaktif'])->default('aktif');
            $table->dateTime('last_login_at')->nullable();
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('users');
        Schema::dropIfExists('password_reset_tokens');
        Schema::dropIfExists('sessions');
    }
};
