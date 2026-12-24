<?php

namespace App\Http\Requests\Booking;

use Illuminate\Foundation\Http\FormRequest;

class CancelRequestForm extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'bank_ewallet' => ['required', 'string', 'in:BCA,BRI,Mandiri,DANA,OVO,GOPAY'],
            'nomor_rekening' => ['required', 'string', 'min:5', 'max:50'],
            'atas_nama' => ['required', 'string', 'min:2', 'max:150'],
        ];
    }
}
