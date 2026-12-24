<?php

namespace App\Http\Requests\Booking;

use Illuminate\Foundation\Http\FormRequest;

class CheckoutBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1', 'max:20'],
            'items.*.lapangan_id' => ['required', 'integer', 'exists:lapangans,id'],
            'items.*.tanggal' => ['required', 'date_format:Y-m-d'],
            'items.*.jadwal_waktu_id' => ['required', 'integer', 'exists:jadwal_waktus,id'],
        ];
    }

    public function messages(): array
    {
        return [
            'items.required' => 'Keranjang booking tidak boleh kosong.',
            'items.min' => 'Pilih minimal 1 slot untuk checkout.',
            'items.*.lapangan_id.required' => 'Lapangan wajib dipilih.',
            'items.*.tanggal.date_format' => 'Format tanggal harus YYYY-MM-DD.',
            'items.*.jadwal_waktu_id.required' => 'Slot jam wajib dipilih.',
        ];
    }
}
