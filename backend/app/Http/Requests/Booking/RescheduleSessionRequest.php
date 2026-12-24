<?php

namespace App\Http\Requests\Booking;

use Illuminate\Foundation\Http\FormRequest;

class RescheduleSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'tanggal_baru' => ['required', 'date_format:Y-m-d'],
            'jadwal_waktu_id' => ['required', 'integer', 'exists:jadwal_waktus,id'],
        ];
    }
}
