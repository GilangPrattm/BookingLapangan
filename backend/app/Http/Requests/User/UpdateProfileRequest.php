<?php

namespace App\Http\Requests\User;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $userId = $this->user()?->id;

        return [
            'nama' => ['required', 'string', 'max:150'],
            'username' => ['required', 'string', 'min:3', 'max:100', 'alpha_dash', Rule::unique('users', 'username')->ignore($userId)],
            'no_hp' => ['required', 'string', 'min:8', 'max:25'],
            'pekerjaan' => ['nullable', 'string', 'max:100'],
            'pekerjaan_lain' => ['nullable', 'required_if:pekerjaan,Lainnya', 'string', 'max:150'],
        ];
    }

    public function messages(): array
    {
        return [
            'nama.required' => 'Nama lengkap wajib diisi.',
            'username.required' => 'Username wajib diisi.',
            'username.unique' => 'Username sudah digunakan pengguna lain.',
            'no_hp.required' => 'Nomor WhatsApp/HP wajib diisi.',
            'pekerjaan_lain.required_if' => 'Sebutkan pekerjaan Anda jika memilih Lainnya.',
        ];
    }
}
