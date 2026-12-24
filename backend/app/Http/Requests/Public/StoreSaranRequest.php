<?php

namespace App\Http\Requests\Public;

use Illuminate\Foundation\Http\FormRequest;

class StoreSaranRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'kategori' => ['required', 'string', 'in:fasilitas,pelayanan,booking,harga,lainnya'],
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'pesan' => ['required', 'string', 'min:5', 'max:2000'],
            'is_anonim' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'kategori.required' => 'Topik saran wajib dipilih.',
            'kategori.in' => 'Topik saran tidak valid.',
            'rating.required' => 'Rating bintang wajib dipilih.',
            'rating.min' => 'Rating minimal 1 bintang.',
            'rating.max' => 'Rating maksimal 5 bintang.',
            'pesan.required' => 'Pesan saran wajib diisi.',
            'pesan.min' => 'Pesan saran minimal 5 karakter.',
        ];
    }
}
