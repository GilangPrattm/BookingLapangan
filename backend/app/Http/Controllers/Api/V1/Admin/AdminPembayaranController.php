<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\JadwalDetail;
use App\Models\Pembayaran;
use App\Services\KeuanganService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

class AdminPembayaranController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly KeuanganService $keuanganService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Pembayaran::with(['booking.user:id,nama,username', 'booking.lapangan:id,nama_lapangan'])
            ->latest('id');

        if ($request->filled('status')) {
            $query->where('status_verifikasi', $request->input('status'));
        }
        if ($request->filled('tanggal')) {
            $query->whereDate('created_at', $request->input('tanggal'));
        }

        $perPage = min(100, max(5, (int) ($request->integer('per_page') ?: 15)));
        $paginator = $query->paginate($perPage);

        $data = collect($paginator->items())->map(fn (Pembayaran $p) => [
            'id' => $p->id,
            'booking_id' => $p->booking_id,
            'kode_booking' => $p->booking?->kode_booking,
            'nama_user' => $p->booking?->user?->nama,
            'nama_lapangan' => $p->booking?->lapangan?->nama_lapangan,
            'tipe' => $p->tipe,
            'amount' => (float) $p->amount,
            'method' => $p->method,
            'status_verifikasi' => $p->status_verifikasi,
            'bukti_url' => $p->bukti_pembayaran ? url('/api/v1/files/bukti-pembayaran/'.$p->bukti_pembayaran) : null,
            'verified_at' => $p->verified_at?->toIso8601String(),
            'created_at' => $p->created_at?->toIso8601String(),
        ])->all();

        $summary = [
            'menunggu' => Pembayaran::where('status_verifikasi', 'menunggu')->count(),
            'valid' => Pembayaran::where('status_verifikasi', 'valid')->count(),
            'tidak_valid' => Pembayaran::where('status_verifikasi', 'tidak_valid')->count(),
            'total_valid_amount' => round((float) Pembayaran::where('status_verifikasi', 'valid')->sum('amount'), 2),
        ];

        return $this->paginatedResponse($paginator, $data, 'Berhasil memuat daftar pembayaran.', ['summary' => $summary]);
    }

    public function validatePayment(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'aksi' => ['required', Rule::in(['valid', 'tolak'])],
            'alasan_penolakan' => ['nullable', 'string', 'max:500'],
        ]);

        $admin = $request->user();

        $result = DB::transaction(function () use ($id, $validated, $admin) {
            $pembayaran = Pembayaran::where('id', $id)->lockForUpdate()->firstOrFail();

            if ($pembayaran->status_verifikasi !== 'menunggu') {
                throw new UnprocessableEntityHttpException('Pembayaran ini sudah pernah diverifikasi sebelumnya.');
            }

            $booking = Booking::with('lapangan')
                ->where('id', $pembayaran->booking_id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($validated['aksi'] === 'valid') {
                $pembayaran->status_verifikasi = 'valid';
                $pembayaran->verified_by = $admin->id;
                $pembayaran->verified_at = now();
                $pembayaran->save();

                $totalValid = round((float) Pembayaran::where('booking_id', $booking->id)->where('status_verifikasi', 'valid')->sum('amount'), 2);
                $totalDp = round((float) Pembayaran::where('booking_id', $booking->id)->where('status_verifikasi', 'valid')->where('tipe', 'DP')->sum('amount'), 2);
                $remaining = max(0.0, round((float) $booking->total_amount - $totalValid, 2));

                $booking->dp_amount = $totalDp;
                $booking->remaining_amount = $remaining;
                $booking->approved_by = $admin->id;
                $booking->approved_at = now();

                if ($remaining <= 0.01) {
                    $booking->remaining_amount = 0;
                    $booking->status = 'disetujui';
                    $booking->payment_status = 'lunas';
                } else {
                    $booking->status = 'belum_lunas';
                    $booking->payment_status = 'dp_bayar';
                }
                $booking->save();

                $this->keuanganService->recordBookingPayment($pembayaran, $booking, $admin->id);
            } else {
                $pembayaran->status_verifikasi = 'tidak_valid';
                $pembayaran->verified_by = $admin->id;
                $pembayaran->verified_at = now();
                $pembayaran->save();

                $booking->status = 'ditolak';
                $booking->payment_status = 'dibatalkan';
                $booking->alasan_penolakan = $validated['alasan_penolakan'] ?? 'Bukti pembayaran tidak valid.';
                $booking->save();

                JadwalDetail::where('booking_id', $booking->id)->update([
                    'status' => 'tersedia',
                    'booking_id' => null,
                ]);
            }

            return [
                'pembayaran_id' => $pembayaran->id,
                'status_verifikasi' => $pembayaran->status_verifikasi,
                'booking_id' => $booking->id,
                'booking_status' => $booking->status,
                'payment_status' => $booking->payment_status,
                'dp_amount' => (float) $booking->dp_amount,
                'remaining_amount' => (float) $booking->remaining_amount,
            ];
        });

        $msg = $validated['aksi'] === 'valid'
            ? 'Pembayaran valid dan tercatat di laporan keuangan.'
            : 'Pembayaran ditolak dan slot telah dilepas.';

        return $this->successResponse($result, $msg);
    }

    public function settleBooking(Request $request, int $bookingId): JsonResponse
    {
        $validated = $request->validate([
            'method' => ['sometimes', Rule::in(['tunai', 'qris', 'bank_transfer'])],
        ]);

        $admin = $request->user();
        $method = $validated['method'] ?? 'tunai';

        $result = DB::transaction(function () use ($bookingId, $admin, $method) {
            $booking = Booking::with('lapangan')
                ->where('id', $bookingId)
                ->lockForUpdate()
                ->firstOrFail();

            $remaining = round((float) $booking->remaining_amount, 2);
            if ($remaining <= 0 || $booking->payment_status === 'lunas') {
                throw new UnprocessableEntityHttpException('Booking ini sudah lunas.');
            }

            if (in_array($booking->status, ['ditolak', 'dibatalkan', 'hold'], true)) {
                throw new UnprocessableEntityHttpException('Booking tidak dapat dilunasi pada status saat ini.');
            }

            $pembayaran = Pembayaran::create([
                'booking_id' => $booking->id,
                'tipe' => 'Pelunasan',
                'bukti_pembayaran' => null,
                'amount' => $remaining,
                'method' => $method,
                'status_verifikasi' => 'valid',
                'verified_by' => $admin->id,
                'verified_at' => now(),
            ]);

            $booking->remaining_amount = 0;
            $booking->status = 'disetujui';
            $booking->payment_status = 'lunas';
            $booking->approved_by ??= $admin->id;
            $booking->approved_at ??= now();
            $booking->save();

            $this->keuanganService->recordBookingPayment($pembayaran, $booking, $admin->id);

            return [
                'booking_id' => $booking->id,
                'pembayaran_id' => $pembayaran->id,
                'amount_paid' => $remaining,
                'status' => $booking->status,
                'payment_status' => $booking->payment_status,
            ];
        });

        return $this->successResponse($result, 'Pelunasan offline berhasil dicatat ke laporan keuangan.');
    }
}
