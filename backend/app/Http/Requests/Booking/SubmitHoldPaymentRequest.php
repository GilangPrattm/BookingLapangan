<?php

namespace App\Http\Requests\Booking;

use Illuminate\Foundation\Http\FormRequest;

class SubmitHoldPaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'booking_ids' => ['required', 'array', 'min:1'],
            'booking_ids.*' => ['integer'],
            'produk' => ['nullable', 'array'],
            'produk.*.produk_id' => ['required_with:produk', 'integer', 'exists:produks,id'],
            'produk.*.qty' => ['required_with:produk', 'integer', 'min:1', 'max:100'],
            'metode_pembayaran' => ['required', 'string', 'in:qris,bca,mandiri'],
            'payment_type' => ['required', 'string', 'in:lunas,dp'],
            'bukti_pembayaran' => [
                'required',
                'file',
                'mimes:jpg,jpeg,png,pdf',
                'mimetypes:image/jpeg,image/png,application/pdf',
                'max:5120',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'booking_ids.required' => 'Data booking hold tidak ditemukan.',
            'metode_pembayaran.in' => 'Metode pembayaran harus QRIS, BCA, atau Mandiri.',
            'payment_type.in' => 'Tipe pembayaran harus lunas atau dp.',
            'bukti_pembayaran.required' => 'Bukti pembayaran wajib diunggah.',
            'bukti_pembayaran.mimes' => 'Bukti pembayaran harus berformat JPG, PNG, atau PDF.',
            'bukti_pembayaran.max' => 'Ukuran file bukti pembayaran maksimal 5MB.',
        ];
    }
}
