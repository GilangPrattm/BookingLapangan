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
        $this->merge([
            'nama' => is_string($this->input('nama')) ? trim($this->input('nama')) : $this->input('nama'),
            'username' => is_string($this->input('username')) ? trim($this->input('username')) : $this->input('username'),
            'email' => is_string($this->input('email')) ? strtolower(trim($this->input('email'))) : $this->input('email'),
        ]);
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
            'password.required' => 'Password wajib diisi.',
            'password.min' => 'Password minimal 6 karakter.',
            'password.mixed' => 'Password harus mengandung huruf besar dan huruf kecil.',
            'password.numbers' => 'Password harus mengandung angka.',
        ];
    }
}
