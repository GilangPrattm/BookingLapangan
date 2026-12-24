<?php

namespace App\Support;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;

trait ApiResponse
{
    protected function paginatedResponse(
        LengthAwarePaginator $paginator,
        mixed $data,
        string $message = 'Berhasil.',
        ?array $extraMeta = null
    ): JsonResponse {
        $meta = [
            'current_page' => $paginator->currentPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'last_page' => $paginator->lastPage(),
        ];

        if ($extraMeta !== null) {
            $meta = array_merge($meta, $extraMeta);
        }

        return $this->successResponse($data, $message, 200, $meta);
    }

    protected function successResponse(
        mixed $data = null,
        string $message = 'Berhasil.',
        int $status = 200,
        ?array $meta = null
    ): JsonResponse {
        $payload = [
            'message' => $message,
            'data' => $data,
        ];

        if ($meta !== null) {
            $payload['meta'] = $meta;
        }

        return response()->json($payload, $status);
    }

    protected function errorResponse(
        string $message = 'Terjadi kesalahan.',
        int $status = 400,
        ?array $errors = null
    ): JsonResponse {
        $payload = [
            'message' => $message,
        ];

        if ($errors !== null) {
            $payload['errors'] = $errors;
        }

        return response()->json($payload, $status);
    }
}
