<?php

namespace App\Http\Requests\Member;

use Illuminate\Foundation\Http\FormRequest;

class SubmitMemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'lapangan_id' => ['required', 'integer', 'exists:lapangans,id'],
            'durasi_bulan' => ['required', 'integer', 'in:1,2,3'],
            'metode_pembayaran' => ['required', 'string', 'in:qris,bca,mandiri'],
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
            'durasi_bulan.in' => 'Durasi paket harus 1, 2, atau 3 bulan.',
            'metode_pembayaran.in' => 'Metode pembayaran harus QRIS, BCA, atau Mandiri.',
            'bukti_pembayaran.required' => 'Bukti transfer wajib diunggah.',
            'bukti_pembayaran.mimes' => 'Bukti transfer harus berformat JPG, PNG, atau PDF.',
            'bukti_pembayaran.max' => 'Ukuran bukti transfer maksimal 5MB.',
        ];
    }
}
