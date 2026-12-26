<?php

namespace App\Http\Requests\Auth;

use App\Models\User;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $noHp = $this->input('no_hp');
        $normalizedNoHp = is_string($noHp) ? $this->normalizeIndonesianPhone($noHp) : $noHp;

        $this->merge([
            'nama' => is_string($this->input('nama')) ? trim($this->input('nama')) : $this->input('nama'),
            'username' => is_string($this->input('username')) ? trim($this->input('username')) : $this->input('username'),
            'email' => is_string($this->input('email')) ? strtolower(trim($this->input('email'))) : $this->input('email'),
            'no_hp' => $normalizedNoHp,
        ]);
    }

    private function normalizeIndonesianPhone(string $value): string
    {
        $digits = preg_replace('/\D+/', '', $value) ?? '';

        if (str_starts_with($digits, '62')) {
            $digits = substr($digits, 2);
        }

        $digits = ltrim($digits, '0');

        return $digits !== '' ? '+62'.$digits : '';
    }

    public function rules(): array
    {
        return [
            'nama' => ['required', 'string', 'max:150'],
            'username' => [
                'required',
                'string',
                'min:3',
                'max:100',
                'alpha_dash',
                function (string $attribute, mixed $value, Closure $fail): void {
                    $exists = User::whereRaw('LOWER(username) = ?', [strtolower((string) $value)])->exists();
                    if ($exists) {
                        $fail('Username sudah terpakai. Silakan pilih username lain.');
                    }
                },
            ],
            'email' => [
                'required',
                'string',
                'email:rfc',
                'max:200',
                function (string $attribute, mixed $value, Closure $fail): void {
                    $exists = User::whereRaw('LOWER(email) = ?', [strtolower((string) $value)])->exists();
                    if ($exists) {
                        $fail('Email sudah terdaftar.');
                    }
                },
            ],
            'no_hp' => [
                'required',
                'string',
                'regex:/^\+628[1-9]\d{7,10}$/',
            ],
            'password' => ['required', Password::min(6)->mixedCase()->numbers()],
        ];
    }

    public function messages(): array
    {
        return [
            'nama.required' => 'Nama lengkap wajib diisi.',
            'username.required' => 'Username wajib diisi.',
            'username.min' => 'Username minimal 3 karakter.',
            'username.alpha_dash' => 'Username hanya boleh berisi huruf, angka, strip, dan garis bawah.',
            'email.required' => 'Email wajib diisi.',
            'email.email' => 'Format email tidak valid.',
            'no_hp.required' => 'Nomor WhatsApp/HP wajib diisi.',
            'no_hp.regex' => 'Nomor WhatsApp/HP tidak valid. Gunakan nomor Indonesia tanpa 0 di depan, contoh 81234567890.',
            'password.required' => 'Password wajib diisi.',
            'password.min' => 'Password minimal 6 karakter.',
            'password.mixed' => 'Password harus mengandung huruf besar dan huruf kecil.',
            'password.numbers' => 'Password harus mengandung angka.',
        ];
    }
}
