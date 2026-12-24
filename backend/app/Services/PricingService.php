<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\DetailBooking;
use Carbon\Carbon;

class PricingService
{
    public const REGULAR_HOLD_MINUTES = 7;

    public const MEMBER_HOLD_MINUTES = 10;

    public const DP_PERCENT = 50;

    public const REGULAR_CANCEL_RESCHEDULE_HOURS = 5;

    public const REGULAR_MAX_RESCHEDULE = 1;

    public const MEMBER_MAX_RESCHEDULE = 3;

    public const REGULAR_MAX_DAYS_AHEAD = 7;

    /**
     * Hitung seluruh nominal pembayaran booking reguler di backend.
     *
     * @return array{
     *     total_sewa: float,
     *     total_produk: float,
     *     grand_total: float,
     *     dp_amount: float,
     *     remaining_if_dp: float
     * }
     */
    public function calculateTotals(float $slotSubtotal, float $productSubtotal = 0.0): array
    {
        $totalSewa = round(max(0, $slotSubtotal), 2);
        $totalProduk = round(max(0, $productSubtotal), 2);
        $grandTotal = round($totalSewa + $totalProduk, 2);
        $dpAmount = round($grandTotal * (self::DP_PERCENT / 100), 2);
        $remainingIfDp = round($grandTotal - $dpAmount, 2);

        return [
            'total_sewa' => $totalSewa,
            'total_produk' => $totalProduk,
            'grand_total' => $grandTotal,
            'dp_amount' => $dpAmount,
            'remaining_if_dp' => $remainingIfDp,
        ];
    }

    /**
     * Hitung jumlah yang dibayar sekarang berdasarkan tipe pembayaran (lunas / dp 50%).
     */
    public function calculatePaymentAmount(float $grandTotal, string $paymentType): float
    {
        $grandTotal = round(max(0, $grandTotal), 2);

        if ($paymentType === 'dp') {
            return round($grandTotal * (self::DP_PERCENT / 100), 2);
        }

        return $grandTotal;
    }

    /**
     * Hitung estimasi refund per sesi di backend.
     * - Jika booking lunas/selesai: refund = harga sesi tersebut.
     * - Jika booking DP: refund proporsional = floor(harga_sesi * (dp_amount / total_amount)).
     */
    public function calculateSessionRefund(Booking $booking, DetailBooking $detail): float
    {
        $hargaSesi = (float) $detail->harga;
        $totalTagihan = (float) $booking->total_amount;
        $totalDp = (float) $booking->dp_amount;
        $paymentStatus = strtolower((string) $booking->payment_status);

        if ($paymentStatus === 'lunas') {
            return round($hargaSesi, 2);
        }

        if ($paymentStatus === 'dp_bayar') {
            if ($totalTagihan > 0) {
                return floor($hargaSesi * ($totalDp / $totalTagihan));
            }

            return floor($totalDp);
        }

        return 0.0;
    }

    public function generateKodeBooking(string $prefix, Carbon $date, int $id): string
    {
        return sprintf('%s-%s-%04d', strtoupper($prefix), $date->format('Ymd'), $id);
    }

    public function generateKodeMember(int $id): string
    {
        return sprintf('MMBR%08d', $id);
    }
}
