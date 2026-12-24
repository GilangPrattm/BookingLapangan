<?php

namespace App\Http\Controllers\Api\V1\User;

use App\Http\Controllers\Controller;
use App\Http\Requests\Booking\CancelRequestForm;
use App\Http\Requests\Booking\RescheduleSessionRequest;
use App\Models\Booking;
use App\Models\DetailBooking;
use App\Models\HistoryUbahJadwal;
use App\Models\Member;
use App\Models\MemberJadwal;
use App\Services\PricingService;
use App\Services\RescheduleAndRefundService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HistoryController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly PricingService $pricingService,
        private readonly RescheduleAndRefundService $rescheduleAndRefundService,
    ) {}

    public function regularBookings(Request $request): JsonResponse
    {
        $user = $request->user();

        $sessions = DetailBooking::with([
            'booking.lapangan:id,nama_lapangan',
            'jadwalWaktu:id,jam_mulai,jam_selesai',
            'pembatalan',
            'historyUbahJadwals' => fn ($q) => $q->where('tipe', 'reguler'),
        ])
            ->whereHas('booking', fn ($q) => $q->where('user_id', $user->id)
                ->where('tipe_booking', 'reguler')
                ->where('status', '!=', 'hold'))
            ->orderByDesc('id')
            ->get()
            ->map(function (DetailBooking $detail) {
                $booking = $detail->booking;
                $jamMulai = $detail->jadwalWaktu->jam_mulai;
                $jamSelesai = $detail->jadwalWaktu->jam_selesai;
                $beforeDeadline = ! $this->rescheduleAndRefundService->isPastDeadline(
                    $booking->tanggal->toDateString(),
                    $jamMulai
                );
                $sudahUbah = $detail->historyUbahJadwals->isNotEmpty();
                $isActiveBooking = $detail->status === 'aktif'
                    && ! in_array($booking->status, ['selesai', 'dibatalkan', 'ditolak'], true);
                $hasCancel = $detail->pembatalan !== null;

                return [
                    'detail_booking_id' => $detail->id,
                    'booking_id' => $booking->id,
                    'kode_booking' => $booking->kode_booking,
                    'lapangan_id' => $booking->lapangan_id,
                    'nama_lapangan' => $booking->lapangan?->nama_lapangan,
                    'tanggal' => $booking->tanggal->toDateString(),
                    'jam_mulai' => substr($jamMulai, 0, 5),
                    'jam_selesai' => substr($jamSelesai, 0, 5),
                    'jam_display' => substr($jamMulai, 0, 5).' - '.substr($jamSelesai, 0, 5),
                    'harga_sesi' => (float) $detail->harga,
                    'status_sesi' => $detail->status,
                    'status_booking' => $booking->status,
                    'payment_status' => $booking->payment_status,
                    'total_amount' => (float) $booking->total_amount,
                    'dp_amount' => (float) $booking->dp_amount,
                    'remaining_amount' => (float) $booking->remaining_amount,
                    'sudah_ubah' => $sudahUbah,
                    'status_pembatalan' => $detail->pembatalan?->status,
                    'can_reschedule' => $beforeDeadline && $isActiveBooking && ! $sudahUbah && ! $hasCancel,
                    'can_cancel' => $beforeDeadline && $isActiveBooking && ! $hasCancel,
                    'refund_estimate' => $this->pricingService->calculateSessionRefund($booking, $detail),
                ];
            })
            ->values();

        return $this->successResponse($sessions, 'Berhasil memuat riwayat booking reguler.');
    }

    public function regularBookingDetail(Request $request, int $id): JsonResponse
    {
        $booking = Booking::with([
            'user:id,nama,username',
            'lapangan:id,nama_lapangan',
            'details.jadwalWaktu:id,jam_mulai,jam_selesai',
            'details.pembatalan',
            'bookingProduks',
            'pembayarans',
        ])->where('tipe_booking', 'reguler')->find($id);

        if (! $booking) {
            return $this->errorResponse('Data booking tidak ditemukan.', 404);
        }

        if ($booking->user_id !== $request->user()->id) {
            return $this->errorResponse('Anda tidak memiliki akses ke booking ini.', 403);
        }

        $showQr = in_array($booking->status, ['disetujui', 'selesai', 'belum_lunas'], true)
            || $booking->payment_status === 'dp_bayar';

        return $this->successResponse([
            'id' => $booking->id,
            'kode_booking' => $booking->kode_booking,
            'pemesan' => $booking->user?->nama,
            'nama_lapangan' => $booking->lapangan?->nama_lapangan,
            'tanggal' => $booking->tanggal->toDateString(),
            'status_booking' => $booking->status,
            'payment_status' => $booking->payment_status,
            'payment_method' => $booking->payment_method,
            'total_amount' => (float) $booking->total_amount,
            'dp_amount' => (float) $booking->dp_amount,
            'remaining_amount' => (float) $booking->remaining_amount,
            'alasan_penolakan' => $booking->alasan_penolakan,
            'qr_payload' => $showQr ? "BOOKING:{$booking->kode_booking}|VALID" : null,
            'slots' => $booking->details->map(fn (DetailBooking $d) => [
                'detail_booking_id' => $d->id,
                'jam_display' => substr($d->jadwalWaktu->jam_mulai, 0, 5).' - '.substr($d->jadwalWaktu->jam_selesai, 0, 5),
                'harga' => (float) $d->harga,
                'status' => $d->status,
                'refund' => $d->pembatalan ? [
                    'id' => $d->pembatalan->id,
                    'status' => $d->pembatalan->status,
                    'jumlah_refund' => (float) $d->pembatalan->jumlah_refund,
                    'keterangan' => $d->pembatalan->keterangan,
                    'bukti_refund_url' => $d->pembatalan->bukti_refund
                        ? url('/api/v1/files/bukti-refund/'.$d->pembatalan->bukti_refund)
                        : null,
                ] : null,
            ])->all(),
            'produk' => $booking->bookingProduks->map(fn ($p) => [
                'nama_produk' => $p->nama_produk_snapshot,
                'harga_satuan' => (float) $p->harga_satuan,
                'qty' => $p->qty,
                'subtotal' => (float) $p->subtotal,
            ])->all(),
            'pembayarans' => $booking->pembayarans->map(fn ($p) => [
                'id' => $p->id,
                'tipe' => $p->tipe,
                'amount' => (float) $p->amount,
                'method' => $p->method,
                'status_verifikasi' => $p->status_verifikasi,
                'bukti_url' => $p->bukti_pembayaran
                    ? url('/api/v1/files/bukti-pembayaran/'.$p->bukti_pembayaran)
                    : null,
            ])->all(),
        ], 'Berhasil memuat detail booking.');
    }

    public function rescheduleRegular(RescheduleSessionRequest $request, int $detailId): JsonResponse
    {
        $v = $request->validated();
        $result = $this->rescheduleAndRefundService->rescheduleRegularSession(
            $request->user(),
            $detailId,
            $v['tanggal_baru'],
            (int) $v['jadwal_waktu_id'],
        );

        return $this->successResponse($result, 'Jadwal booking berhasil diubah.');
    }

    public function cancelRegular(CancelRequestForm $request, int $detailId): JsonResponse
    {
        $v = $request->validated();
        $result = $this->rescheduleAndRefundService->requestRegularSessionCancel(
            $request->user(),
            $detailId,
            $v['bank_ewallet'],
            $v['nomor_rekening'],
            $v['atas_nama'],
        );

        return $this->successResponse(
            $result,
            'Pengajuan pembatalan berhasil dikirim. Dana refund: Rp '.number_format($result['jumlah_refund'], 0, ',', '.'),
            201
        );
    }

    public function members(Request $request): JsonResponse
    {
        $user = $request->user();

        $members = Member::with(['lapangan:id,nama_lapangan', 'memberJadwals', 'historyUbahJadwals' => fn ($q) => $q->where('tipe', 'member')])
            ->where('user_id', $user->id)
            ->latest('id')
            ->get()
            ->map(function (Member $m) {
                $used = $m->historyUbahJadwals->count();

                return [
                    'id' => $m->id,
                    'kode_member' => $m->kode_member,
                    'lapangan_id' => $m->lapangan_id,
                    'nama_lapangan' => $m->lapangan?->nama_lapangan,
                    'durasi_bulan' => $m->durasi_bulan,
                    'tanggal_mulai' => $m->tanggal_mulai?->toDateString(),
                    'tanggal_berakhir' => $m->tanggal_berakhir?->toDateString(),
                    'total_bayar' => (float) $m->total_bayar,
                    'status' => $m->status,
                    'alasan_penolakan' => $m->alasan_penolakan,
                    'total_sesi' => $m->memberJadwals->count(),
                    'used_reschedule' => $used,
                    'sisa_ubah' => max(0, PricingService::MEMBER_MAX_RESCHEDULE - $used),
                ];
            })->values();

        return $this->successResponse($members, 'Berhasil memuat riwayat membership.');
    }

    public function memberDetail(Request $request, int $id): JsonResponse
    {
        $member = Member::with([
            'user:id,nama',
            'lapangan:id,nama_lapangan',
            'memberJadwals' => fn ($q) => $q->orderBy('tanggal_booking')->orderBy('jam_mulai'),
        ])->find($id);

        if (! $member) {
            return $this->errorResponse('Data membership tidak ditemukan.', 404);
        }

        if ($member->user_id !== $request->user()->id) {
            return $this->errorResponse('Anda tidak memiliki akses ke membership ini.', 403);
        }

        $used = HistoryUbahJadwal::where('member_id', $member->id)->where('tipe', 'member')->count();

        return $this->successResponse([
            'id' => $member->id,
            'kode_member' => $member->kode_member,
            'pemesan' => $member->user?->nama,
            'lapangan_id' => $member->lapangan_id,
            'nama_lapangan' => $member->lapangan?->nama_lapangan,
            'durasi_bulan' => $member->durasi_bulan,
            'tanggal_mulai' => $member->tanggal_mulai?->toDateString(),
            'tanggal_berakhir' => $member->tanggal_berakhir?->toDateString(),
            'total_bayar' => (float) $member->total_bayar,
            'status' => $member->status,
            'alasan_penolakan' => $member->alasan_penolakan,
            'used_reschedule' => $used,
            'sisa_ubah' => max(0, PricingService::MEMBER_MAX_RESCHEDULE - $used),
            'qr_payload' => $member->status === 'aktif' ? "MEMBER:{$member->kode_member}|VALID" : null,
            'jadwal_list' => $member->memberJadwals->map(fn (MemberJadwal $mj) => [
                'member_jadwal_id' => $mj->id,
                'tanggal' => $mj->tanggal_booking->toDateString(),
                'jam_mulai' => substr($mj->jam_mulai, 0, 5),
                'jam_selesai' => substr($mj->jam_selesai, 0, 5),
                'jam_display' => substr($mj->jam_mulai, 0, 5).' - '.substr($mj->jam_selesai, 0, 5),
                'status' => $mj->status,
            ])->all(),
        ], 'Berhasil memuat detail membership.');
    }

    public function rescheduleMember(RescheduleSessionRequest $request, int $memberJadwalId): JsonResponse
    {
        $v = $request->validated();
        $result = $this->rescheduleAndRefundService->rescheduleMemberSession(
            $request->user(),
            $memberJadwalId,
            $v['tanggal_baru'],
            (int) $v['jadwal_waktu_id'],
        );

        return $this->successResponse($result, 'Jadwal member berhasil diubah.');
    }
}
