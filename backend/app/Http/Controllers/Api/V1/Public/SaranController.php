<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Http\Requests\Public\StoreSaranRequest;
use App\Http\Resources\TestimoniResource;
use App\Models\Saran;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class SaranController extends Controller
{
    use ApiResponse;

    public function store(StoreSaranRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        $saran = Saran::create([
            'user_id' => $user->id,
            'nama' => $user->nama,
            'email' => $user->email,
            'kategori' => $validated['kategori'],
            'rating' => $validated['rating'],
            'pesan' => trim($validated['pesan']),
            'is_anonim' => (bool) ($validated['is_anonim'] ?? false),
        ]);

        return $this->successResponse(
            new TestimoniResource($saran),
            'Terima kasih! Saran dan masukan Anda telah diterima.',
            201
        );
    }
}
