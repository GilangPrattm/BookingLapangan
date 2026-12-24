<?php

namespace App\Http\Requests\Booking;

use Illuminate\Foundation\Http\FormRequest;

class RegularSlotRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'lapangan_id' => ['required', 'integer', 'exists:lapangans,id'],
            'tanggal' => ['required', 'date_format:Y-m-d'],
            'jadwal_waktu_id' => ['required', 'integer', 'exists:jadwal_waktus,id'],
        ];
    }

    public function messages(): array
    {
        return [
            'lapangan_id.required' => 'Lapangan wajib dipilih.',
            'tanggal.required' => 'Tanggal wajib diisi.',
            'tanggal.date_format' => 'Format tanggal harus YYYY-MM-DD.',
            'jadwal_waktu_id.required' => 'Slot waktu wajib dipilih.',
        ];
    }
}
