<?php

namespace App\Http\Controllers\Api\V1\User;

use App\Http\Controllers\Controller;
use App\Http\Requests\Booking\CancelHoldRequest;
use App\Http\Requests\Booking\CheckoutBookingRequest;
use App\Http\Requests\Booking\RegularSlotRequest;
use App\Http\Requests\Booking\SubmitHoldPaymentRequest;
use App\Services\BookingService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BookingHoldController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly BookingService $bookingService,
    ) {}

    public function holdSlot(RegularSlotRequest $request): JsonResponse
    {
        $v = $request->validated();
        $result = $this->bookingService->holdSlot(
            $request->user(),
            (int) $v['lapangan_id'],
            $v['tanggal'],
            (int) $v['jadwal_waktu_id']
        );

        return $this->successResponse($result, 'Slot reguler berhasil dikunci selama 7 menit.');
    }

    public function unholdSlot(RegularSlotRequest $request): JsonResponse
    {
        $v = $request->validated();
        $result = $this->bookingService->unholdSlot(
            $request->user(),
            (int) $v['lapangan_id'],
            $v['tanggal'],
            (int) $v['jadwal_waktu_id']
        );

        return $this->successResponse($result, 'Slot reguler berhasil dilepas.');
    }

    public function checkout(CheckoutBookingRequest $request): JsonResponse
    {
        $result = $this->bookingService->checkout(
            $request->user(),
            $request->validated('items')
        );

        return $this->successResponse(
            $result,
            'Slot berhasil diamankan selama 7 menit.',
            201
        );
    }

    public function activeHold(Request $request): JsonResponse
    {
        $result = $this->bookingService->getActiveHold($request->user());

        return $this->successResponse($result, 'Berhasil memuat data booking hold aktif.');
    }

    public function cancelHold(CancelHoldRequest $request): JsonResponse
    {
        $released = $this->bookingService->cancelHold(
            $request->user(),
            $request->validated('booking_ids')
        );

        return $this->successResponse(
            ['released_bookings' => $released],
            $released > 0 ? 'Hold booking berhasil dibatalkan dan slot telah dilepas.' : 'Tidak ada hold aktif yang perlu dibatalkan.'
        );
    }

    public function submitPayment(SubmitHoldPaymentRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $result = $this->bookingService->submitHoldPayment(
            user: $request->user(),
            bookingIds: $validated['booking_ids'],
            produkItems: $validated['produk'] ?? [],
            metodePembayaran: $validated['metode_pembayaran'],
            paymentType: $validated['payment_type'],
            buktiFile: $request->file('bukti_pembayaran'),
        );

        return $this->successResponse(
            $result,
            'Pembayaran berhasil dikirim! Menunggu verifikasi Admin.'
        );
    }
}
