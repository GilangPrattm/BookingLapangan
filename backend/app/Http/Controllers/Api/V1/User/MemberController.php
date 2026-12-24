<?php

namespace App\Http\Controllers\Api\V1\User;

use App\Http\Controllers\Controller;
use App\Http\Requests\Member\MemberSlotRequest;
use App\Http\Requests\Member\SubmitMemberRequest;
use App\Services\MemberService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MemberController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly MemberService $memberService,
    ) {}

    public function status(Request $request): JsonResponse
    {
        return $this->successResponse(
            $this->memberService->getStatus($request->user()),
            'Berhasil memuat status membership.'
        );
    }

    public function holdSlot(MemberSlotRequest $request): JsonResponse
    {
        $v = $request->validated();
        $hold = $this->memberService->holdSlot(
            $request->user(),
            (int) $v['lapangan_id'],
            $v['tanggal'],
            (int) $v['jadwal_waktu_id'],
        );

        return $this->successResponse($hold, 'Slot berhasil dikunci selama 10 menit.');
    }

    public function unholdSlot(MemberSlotRequest $request): JsonResponse
    {
        $v = $request->validated();
        $hold = $this->memberService->unholdSlot(
            $request->user(),
            (int) $v['lapangan_id'],
            $v['tanggal'],
            (int) $v['jadwal_waktu_id'],
        );

        return $this->successResponse($hold, 'Slot berhasil dilepas.');
    }

    public function resetHold(Request $request): JsonResponse
    {
        $released = $this->memberService->resetHold($request->user());

        return $this->successResponse(
            ['released_bookings' => $released],
            'Semua pilihan slot member telah dilepas.'
        );
    }

    public function store(SubmitMemberRequest $request): JsonResponse
    {
        $v = $request->validated();
        $member = $this->memberService->submitRegistration(
            user: $request->user(),
            lapanganId: (int) $v['lapangan_id'],
            durasiBulan: (int) $v['durasi_bulan'],
            metodePembayaran: $v['metode_pembayaran'],
            buktiFile: $request->file('bukti_pembayaran'),
        );

        return $this->successResponse(
            $member,
            'Pendaftaran membership berhasil dikirim! Silakan tunggu verifikasi Admin.',
            201
        );
    }
}
