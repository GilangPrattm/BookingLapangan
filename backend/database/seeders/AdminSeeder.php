<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $email = env('ADMIN_EMAIL', 'admin@sportfield.local');

        $admin = User::where('email', $email)->first() ?? new User();
        $admin->nama = env('ADMIN_NAME', 'Administrator SportField');
        $admin->username = env('ADMIN_USERNAME', 'admin');
        $admin->email = $email;
        $admin->no_hp = env('ADMIN_PHONE', '081200000000');
        $admin->password = Hash::make(env('ADMIN_PASSWORD', 'ChangeMe123'));
        $admin->role = 'admin';
        $admin->status = 'aktif';
        $admin->is_verified = true;
        $admin->email_verified_at = now();
        $admin->save();
    }
}
