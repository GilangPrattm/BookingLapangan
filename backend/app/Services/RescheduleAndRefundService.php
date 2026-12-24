<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\DetailBooking;
use App\Models\HistoryUbahJadwal;
use App\Models\JadwalDetail;
use App\Models\JadwalHarian;
use App\Models\JadwalWaktu;
use App\Models\Member;
use App\Models\MemberJadwal;
use App\Models\PembatalanBooking;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

class RescheduleAndRefundService
{
    public function __construct(
        private readonly PricingService $pricingService,
        private readonly MemberService $memberService,
    ) {}

    /**
     * Ubah jadwal 1 sesi booking reguler:
     * - Minimal 5 jam sebelum jadwal main
     * - Maksimal 1 kali ubah per sesi
     * - Tanggal baru maksimal H+7
     * - Menggunakan DB::transaction() + lockForUpdate() berurutan pada slot lama & baru
     */
    public function rescheduleRegularSession(User $user, int $detailId, string $newDate, int $newJadwalWaktuId): array
    {
        $today = Carbon::today();
        $maxDate = $today->copy()->addDays(PricingService::REGULAR_MAX_DAYS_AHEAD);
        $targetDate = Carbon::createFromFormat('Y-m-d', $newDate)->startOfDay();

        if ($targetDate->lt($today) || $targetDate->gt($maxDate)) {
            throw new UnprocessableEntityHttpException('Tanggal baru untuk booking reguler harus antara hari ini sampai 7 hari ke depan.');
        }

        return DB::transaction(function () use ($user, $detailId, $newDate, $newJadwalWaktuId, $targetDate, $today) {
            $detail = DetailBooking::with(['booking', 'jadwalWaktu'])
                ->where('id', $detailId)
                ->lockForUpdate()
                ->first();

            if (! $detail || ! $detail->booking) {
                throw new UnprocessableEntityHttpException('Data sesi booking tidak ditemukan.');
            }

            $booking = $detail->booking;
            if ($booking->user_id !== $user->id) {
                throw new AccessDeniedHttpException('Anda tidak berhak mengubah jadwal booking milik pengguna lain.');
            }

            if ($booking->tipe_booking !== 'reguler' || $detail->status !== 'aktif' || in_array($booking->status, ['hold', 'selesai', 'dibatalkan', 'ditolak'], true)) {
                throw new UnprocessableEntityHttpException('Sesi booking ini tidak dapat diubah jadwalnya.');
            }

            if ($this->isPastDeadline($booking->tanggal->toDateString(), $detail->jadwalWaktu->jam_mulai)) {
                throw new UnprocessableEntityHttpException('Batas waktu ubah jadwal (5 jam sebelum main) telah berakhir.');
            }

            $usedCount = HistoryUbahJadwal::where('detail_booking_id', $detail->id)
                ->where('tipe', 'reguler')
                ->count();

            if ($usedCount >= PricingService::REGULAR_MAX_RESCHEDULE) {
                throw new UnprocessableEntityHttpException('Kuota ubah jadwal untuk sesi ini sudah habis (maksimal 1 kali).');
            }

            if (PembatalanBooking::where('detail_booking_id', $detail->id)->exists()) {
                throw new UnprocessableEntityHttpException('Sesi yang sedang diajukan pembatalan tidak dapat diubah jadwalnya.');
            }

            $newWaktu = JadwalWaktu::where('lapangan_id', $booking->lapangan_id)->find($newJadwalWaktuId);
            if (! $newWaktu) {
                throw new UnprocessableEntityHttpException('Slot jam baru tidak valid untuk lapangan ini.');
            }

            if ($targetDate->isSameDay($today) && $newWaktu->jam_mulai < now()->format('H:i:s')) {
                throw new UnprocessableEntityHttpException('Slot jam baru sudah terlewat.');
            }

            $newHarian = JadwalHarian::where('lapangan_id', $booking->lapangan_id)
                ->whereDate('tanggal', $newDate)
                ->first();

            if (! $newHarian || $newHarian->status_hari !== 'tersedia') {
                throw new UnprocessableEntityHttpException('Jadwal pada tanggal baru belum dibuka atau sedang tidak tersedia.');
            }

            $oldHarian = JadwalHarian::where('lapangan_id', $booking->lapangan_id)
                ->whereDate('tanggal', $booking->tanggal->toDateString())
                ->first();

            $oldDetailSlot = $oldHarian
                ? JadwalDetail::where('jadwal_harian_id', $oldHarian->id)
                    ->where('jadwal_waktu_id', $detail->jadwal_waktu_id)
                    ->first()
                : null;

            $newDetailSlot = JadwalDetail::where('jadwal_harian_id', $newHarian->id)
                ->where('jadwal_waktu_id', $newJadwalWaktuId)
                ->first();

            if (! $newDetailSlot) {
                throw new UnprocessableEntityHttpException('Slot baru tidak ditemukan.');
            }

            if ($oldDetailSlot && $oldDetailSlot->id === $newDetailSlot->id) {
                throw new UnprocessableEntityHttpException('Pilih tanggal atau jam yang berbeda dari jadwal sebelumnya.');
            }

            // Kunci slot lama & baru urut id untuk cegah deadlock
            $lockIds = array_values(array_filter([$oldDetailSlot?->id, $newDetailSlot->id]));
            sort($lockIds);
            $lockedSlots = JadwalDetail::with('booking')
                ->whereIn('id', $lockIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $lockedNew = $lockedSlots->get($newDetailSlot->id);
            $lockedOld = $oldDetailSlot ? $lockedSlots->get($oldDetailSlot->id) : null;

            if ($lockedNew->status === 'dibooking') {
                throw new ConflictHttpException('Slot jam baru sudah diambil pengguna lain.');
            }

            if ($lockedNew->status === 'hold') {
                $holder = $lockedNew->booking;
                if ($holder && $holder->status === 'hold' && $holder->expired_at && $holder->expired_at->isFuture()) {
                    throw new ConflictHttpException('Slot jam baru sedang dikunci pengguna lain.');
                }
            }

            $oldDateStr = $booking->tanggal->toDateString();
            $oldJamStr = substr($detail->jadwalWaktu->jam_mulai, 0, 5).' - '.substr($detail->jadwalWaktu->jam_selesai, 0, 5);
            $newJamStr = substr($newWaktu->jam_mulai, 0, 5).' - '.substr($newWaktu->jam_selesai, 0, 5);

            // Lepas slot lama & kunci slot baru
            if ($lockedOld) {
                $lockedOld->status = 'tersedia';
                $lockedOld->booking_id = null;
                $lockedOld->save();
            }

            $lockedNew->status = 'dibooking';
            $lockedNew->booking_id = $booking->id;
            $lockedNew->save();

            $detail->jadwal_waktu_id = $newJadwalWaktuId;
            $detail->save();

            if ($oldDateStr !== $newDate && $booking->details()->where('status', 'aktif')->count() === 1) {
                $booking->tanggal = $newDate;
                $booking->save();
            }

            HistoryUbahJadwal::create([
                'detail_booking_id' => $detail->id,
                'member_id' => null,
                'tipe' => 'reguler',
                'tanggal_lama' => $oldDateStr,
                'jam_lama' => $oldJamStr,
                'tanggal_baru' => $newDate,
                'jam_baru' => $newJamStr,
                'lapangan_id' => $booking->lapangan_id,
                'user_id' => $user->id,
                'waktu_ubah' => now(),
            ]);

            return [
                'detail_booking_id' => $detail->id,
                'tanggal_lama' => $oldDateStr,
                'jam_lama' => $oldJamStr,
                'tanggal_baru' => $newDate,
                'jam_baru' => $newJamStr,
            ];
        });
    }

    /**
     * Ajukan pembatalan & refund PER SESI untuk booking reguler:
     * - Minimal 5 jam sebelum jadwal main
     * - Nominal refund selalu dihitung di backend
     * - Hanya slot sesi ini yang dilepas; booking induk menjadi 'dibatalkan' hanya jika semua sesi batal
     */
    public function requestRegularSessionCancel(
        User $user,
        int $detailId,
        string $bankEwallet,
        string $nomorRekening,
        string $atasNama
    ): array {
        return DB::transaction(function () use ($user, $detailId, $bankEwallet, $nomorRekening, $atasNama) {
            $detail = DetailBooking::with(['booking.lapangan', 'jadwalWaktu'])
                ->where('id', $detailId)
                ->lockForUpdate()
                ->first();

            if (! $detail || ! $detail->booking) {
                throw new UnprocessableEntityHttpException('Data sesi booking tidak ditemukan.');
            }

            $booking = Booking::where('id', $detail->booking_id)->lockForUpdate()->firstOrFail();

            if ($booking->user_id !== $user->id) {
                throw new AccessDeniedHttpException('Anda tidak berhak membatalkan booking milik pengguna lain.');
            }

            if ($booking->tipe_booking !== 'reguler' || $detail->status !== 'aktif' || in_array($booking->status, ['hold', 'selesai', 'dibatalkan', 'ditolak'], true)) {
                throw new UnprocessableEntityHttpException('Sesi booking ini tidak dapat dibatalkan.');
            }

            if ($this->isPastDeadline($booking->tanggal->toDateString(), $detail->jadwalWaktu->jam_mulai)) {
                throw new UnprocessableEntityHttpException('Batas waktu pengajuan pembatalan (5 jam sebelum main) telah berakhir.');
            }

            if (PembatalanBooking::where('detail_booking_id', $detail->id)->exists()) {
                throw new ConflictHttpException('Pengajuan pembatalan untuk sesi ini sudah ada.');
            }

            $refundAmount = $this->pricingService->calculateSessionRefund($booking, $detail);
            $jamMain = substr($detail->jadwalWaktu->jam_mulai, 0, 5).' - '.substr($detail->jadwalWaktu->jam_selesai, 0, 5);

            $pembatalan = PembatalanBooking::create([
                'detail_booking_id' => $detail->id,
                'member_jadwal_id' => null,
                'user_id' => $user->id,
                'nama_lapangan' => $detail->booking->lapangan?->nama_lapangan ?? '-',
                'tanggal_main' => $booking->tanggal->toDateString(),
                'jam_main' => $jamMain,
                'nama_pengaju' => trim($atasNama),
                'bank_ewallet' => $bankEwallet,
                'nomor_rekening' => trim($nomorRekening),
                'atas_nama' => trim($atasNama),
                'jumlah_refund' => $refundAmount,
                'status' => 'pending',
                'keterangan' => "Bank/E-Wallet: {$bankEwallet}",
                'requested_at' => now(),
            ]);

            // Batalkan HANYA sesi ini & lepas slot sesi ini saja
            $detail->status = 'dibatalkan';
            $detail->save();

            $harian = JadwalHarian::where('lapangan_id', $booking->lapangan_id)
                ->whereDate('tanggal', $booking->tanggal->toDateString())
                ->first();

            if ($harian) {
                JadwalDetail::where('jadwal_harian_id', $harian->id)
                    ->where('jadwal_waktu_id', $detail->jadwal_waktu_id)
                    ->where('booking_id', $booking->id)
                    ->update([
                        'status' => 'tersedia',
                        'booking_id' => null,
                    ]);
            }

            // Booking induk menjadi 'dibatalkan' HANYA jika seluruh sesi sudah dibatalkan
            $remainingActive = DetailBooking::where('booking_id', $booking->id)
                ->where('status', 'aktif')
                ->count();

            if ($remainingActive === 0) {
                $booking->status = 'dibatalkan';
                $booking->payment_status = 'dibatalkan';
                $booking->save();
            }

            return [
                'id' => $pembatalan->id,
                'detail_booking_id' => $detail->id,
                'status' => $pembatalan->status,
                'jumlah_refund' => (float) $pembatalan->jumlah_refund,
                'tanggal_main' => $pembatalan->tanggal_main->toDateString(),
                'jam_main' => $pembatalan->jam_main,
                'booking_fully_cancelled' => $remainingActive === 0,
            ];
        });
    }

    /**
     * Ubah jadwal 1 sesi membership:
     * - Kuota maks 3x per paket
     * - Wajib di dalam masa aktif paket (tanggal_mulai s/d tanggal_berakhir)
     * - Tanpa refund mandiri
     * - DB::transaction() + lockForUpdate() berurutan pada slot lama & baru
     */
    public function rescheduleMemberSession(User $user, int $memberJadwalId, string $newDate, int $newJadwalWaktuId): array
    {
        return DB::transaction(function () use ($user, $memberJadwalId, $newDate, $newJadwalWaktuId) {
            $mj = MemberJadwal::with('member')
                ->where('id', $memberJadwalId)
                ->lockForUpdate()
                ->first();

            if (! $mj || ! $mj->member) {
                throw new UnprocessableEntityHttpException('Data sesi member tidak ditemukan.');
            }

            /** @var Member $member */
            $member = $mj->member;
            if ($member->user_id !== $user->id) {
                throw new AccessDeniedHttpException('Anda tidak berhak mengubah jadwal member milik pengguna lain.');
            }

            if ($member->status !== 'aktif' || $mj->status !== 'aktif') {
                throw new UnprocessableEntityHttpException('Membership atau sesi ini sedang tidak aktif.');
            }

            $usedCount = HistoryUbahJadwal::where('member_id', $member->id)
                ->where('tipe', 'member')
                ->count();

            if ($usedCount >= PricingService::MEMBER_MAX_RESCHEDULE) {
                throw new UnprocessableEntityHttpException('Kuota ubah jadwal member (3x) sudah habis.');
            }

            $today = Carbon::today();
            $targetDate = Carbon::createFromFormat('Y-m-d', $newDate)->startOfDay();

            if ($targetDate->lt($today)) {
                throw new UnprocessableEntityHttpException('Tidak dapat memindahkan jadwal ke tanggal yang sudah lewat.');
            }

            // Keputusan pemilik proyek: reschedule member wajib dalam masa aktif paket
            if ($targetDate->lt($member->tanggal_mulai->startOfDay()) || $targetDate->gt($member->tanggal_berakhir->startOfDay())) {
                throw new UnprocessableEntityHttpException(
                    'Tanggal baru wajib berada dalam masa aktif paket ('.$member->tanggal_mulai->format('d/m/Y').' - '.$member->tanggal_berakhir->format('d/m/Y').').'
                );
            }

            $newWaktu = JadwalWaktu::where('lapangan_id', $mj->lapangan_id)->find($newJadwalWaktuId);
            if (! $newWaktu) {
                throw new UnprocessableEntityHttpException('Slot jam baru tidak valid untuk lapangan ini.');
            }

            if ($targetDate->isSameDay($today) && $newWaktu->jam_mulai < now()->format('H:i:s')) {
                throw new UnprocessableEntityHttpException('Slot jam baru sudah terlewat.');
            }

            $newSlotId = $this->memberService->ensureScheduleDetailExists($mj->lapangan_id, $newDate, $newWaktu);
            $oldSlotId = $mj->jadwal_detail_id;

            if ($oldSlotId && $oldSlotId === $newSlotId) {
                throw new UnprocessableEntityHttpException('Pilih tanggal atau jam yang berbeda dari jadwal sebelumnya.');
            }

            $lockIds = array_values(array_filter([$oldSlotId, $newSlotId]));
            sort($lockIds);
            $lockedSlots = JadwalDetail::with('booking')
                ->whereIn('id', $lockIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $lockedNew = $lockedSlots->get($newSlotId);
            $lockedOld = $oldSlotId ? $lockedSlots->get($oldSlotId) : null;

            if ($lockedNew->status === 'dibooking') {
                throw new ConflictHttpException('Slot waktu yang dipilih sudah terisi.');
            }

            if ($lockedNew->status === 'hold') {
                $holder = $lockedNew->booking;
                if ($holder && $holder->status === 'hold' && $holder->expired_at && $holder->expired_at->isFuture()) {
                    throw new ConflictHttpException('Slot waktu yang dipilih sedang dikunci pengguna lain.');
                }
            }

            $oldDateStr = $mj->tanggal_booking->toDateString();
            $oldJamStr = substr($mj->jam_mulai, 0, 5).' - '.substr($mj->jam_selesai, 0, 5);
            $newJamStr = substr($newWaktu->jam_mulai, 0, 5).' - '.substr($newWaktu->jam_selesai, 0, 5);

            if ($lockedOld) {
                $lockedOld->status = 'tersedia';
                $lockedOld->booking_id = null;
                $lockedOld->member_jadwal_id = null;
                $lockedOld->save();
            }

            $lockedNew->status = 'dibooking';
            $lockedNew->member_jadwal_id = $mj->id;
            $lockedNew->save();

            $mj->tanggal_booking = $newDate;
            $mj->jam_mulai = $newWaktu->jam_mulai;
            $mj->jam_selesai = $newWaktu->jam_selesai;
            $mj->jadwal_detail_id = $lockedNew->id;
            $mj->save();

            HistoryUbahJadwal::create([
                'detail_booking_id' => null, // nullable sesuai fix skema!
                'member_id' => $member->id,
                'tipe' => 'member',
                'tanggal_lama' => $oldDateStr,
                'jam_lama' => $oldJamStr,
                'tanggal_baru' => $newDate,
                'jam_baru' => $newJamStr,
                'lapangan_id' => $mj->lapangan_id,
                'user_id' => $user->id,
                'waktu_ubah' => now(),
            ]);

            return [
                'member_jadwal_id' => $mj->id,
                'tanggal_lama' => $oldDateStr,
                'jam_lama' => $oldJamStr,
                'tanggal_baru' => $newDate,
                'jam_baru' => $newJamStr,
                'sisa_ubah' => max(0, PricingService::MEMBER_MAX_RESCHEDULE - ($usedCount + 1)),
            ];
        });
    }

    public function isPastDeadline(string $tanggal, string $jamMulai): bool
    {
        $sessionStart = Carbon::createFromFormat('Y-m-d H:i:s', "{$tanggal} {$jamMulai}");
        $deadline = $sessionStart->copy()->subHours(PricingService::REGULAR_CANCEL_RESCHEDULE_HOURS);

        return now()->gte($deadline);
    }
}
