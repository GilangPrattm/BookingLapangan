<?php

namespace App\Http\Controllers\Api\V1\User;

use App\Http\Controllers\Controller;
use App\Models\Member;
use App\Models\PembatalanBooking;
use App\Models\Pembayaran;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class PrivateFileController extends Controller
{
    use ApiResponse;

    public function show(Request $request, string $type, string $filename): Response
    {
        $folderMap = [
            'bukti-pembayaran' => 'bukti_pembayaran',
            'bukti-refund' => 'bukti_refund',
        ];

        if (! isset($folderMap[$type])) {
            return $this->errorResponse('Tipe file tidak valid.', 404);
        }

        // Cegah path traversal
        $safeName = basename($filename);
        if ($safeName !== $filename || str_contains($safeName, '..')) {
            return $this->errorResponse('Nama file tidak valid.', 400);
        }

        $user = $request->user();
        $isAllowed = $user->isAdmin();

        if (! $isAllowed && $type === 'bukti-pembayaran') {
            $ownsBookingPayment = Pembayaran::where('bukti_pembayaran', $safeName)
                ->whereHas('booking', fn ($q) => $q->where('user_id', $user->id))
                ->exists();

            $ownsMemberPayment = Member::where('bukti_pembayaran', $safeName)
                ->where('user_id', $user->id)
                ->exists();

            $isAllowed = $ownsBookingPayment || $ownsMemberPayment;
        }

        if (! $isAllowed && $type === 'bukti-refund') {
            $isAllowed = PembatalanBooking::where('bukti_refund', $safeName)
                ->where('user_id', $user->id)
                ->exists();
        }

        if (! $isAllowed) {
            return $this->errorResponse('Anda tidak memiliki izin mengakses file ini.', 403);
        }

        $path = $folderMap[$type].'/'.$safeName;
        if (! Storage::disk('local')->exists($path)) {
            return $this->errorResponse('File tidak ditemukan.', 404);
        }

        return Storage::disk('local')->response($path);
    }
}
