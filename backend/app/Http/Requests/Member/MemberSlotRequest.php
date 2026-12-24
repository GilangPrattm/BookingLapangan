<?php

namespace App\Http\Requests\Member;

use Illuminate\Foundation\Http\FormRequest;

class MemberSlotRequest extends FormRequest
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
}
