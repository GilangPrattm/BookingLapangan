<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\JadwalDetail;
use App\Models\JadwalHarian;
use App\Models\JadwalWaktu;
use App\Models\JamOperasional;
use App\Models\Lapangan;
use App\Models\Member;
use App\Models\MemberJadwal;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

class MemberService
{
    private const HARI_MAP = [
        'Monday' => 'Senin',
        'Tuesday' => 'Selasa',
        'Wednesday' => 'Rabu',
        'Thursday' => 'Kamis',
        'Friday' => 'Jumat',
        'Saturday' => 'Sabtu',
        'Sunday' => 'Minggu',
    ];

    public const PACKAGE_QUOTAS = [
        1 => 4,
        2 => 8,
        3 => 12,
    ];

    public function __construct(
        private readonly PricingService $pricingService,
    ) {}

    public function getStatus(User $user): array
    {
        $today = now()->toDateString();

        $latestBlocking = Member::with('lapangan:id,nama_lapangan')
            ->where('user_id', $user->id)
            ->where(function ($q) use ($today) {
                $q->where('status', 'pending')
                    ->orWhere(function ($q2) use ($today) {
                        $q2->where('status', 'aktif')
                            ->whereDate('tanggal_berakhir', '>=', $today);
                    });
            })
            ->latest('id')
            ->first();

        $activeHold = $this->getActiveHoldPayload($user);

        return [
            'status' => $latestBlocking ? $latestBlocking->status : 'none',
            'member' => $latestBlocking ? [
                'id' => $latestBlocking->id,
                'kode_member' => $latestBlocking->kode_member,
                'nama_lapangan' => $latestBlocking->lapangan?->nama_lapangan,
                'durasi_bulan' => $latestBlocking->durasi_bulan,
                'tanggal_mulai' => $latestBlocking->tanggal_mulai?->toDateString(),
                'tanggal_berakhir' => $latestBlocking->tanggal_berakhir?->toDateString(),
                'status' => $latestBlocking->status,
            ] : null,
            'hold_minutes' => PricingService::MEMBER_HOLD_MINUTES,
            'active_hold' => $activeHold,
        ];
    }

    /**
     * Kunci 1 slot jadwal saat user mengklik slot di halaman Member.
     * - Menggunakan DB::transaction() + lockForUpdate() sehingga user lain tidak bisa memilihnya.
     * - Berlaku aturan maksimal 1 slot per minggu ISO (boleh lintas bulan).
     * - Hold berdurasi 10 menit.
     */
    public function holdSlot(User $user, int $lapanganId, string $tanggal, int $jadwalWaktuId): array
    {
        $this->ensureNoBlockingMembership($user);

        $today = Carbon::today();
        $slotDate = Carbon::createFromFormat('Y-m-d', $tanggal)->startOfDay();
        if ($slotDate->lt($today)) {
            throw new UnprocessableEntityHttpException('Tidak dapat memilih jadwal di masa lalu.');
        }

        return DB::transaction(function () use ($user, $lapanganId, $tanggal, $jadwalWaktuId, $slotDate, $today) {
            $lapangan = Lapangan::where('status', 'aktif')->find($lapanganId);
            if (! $lapangan) {
                throw new UnprocessableEntityHttpException('Lapangan tidak ditemukan atau nonaktif.');
            }

            $waktu = JadwalWaktu::where('lapangan_id', $lapanganId)->find($jadwalWaktuId);
            if (! $waktu) {
                throw new UnprocessableEntityHttpException('Slot waktu tidak valid untuk lapangan ini.');
            }

            if ($slotDate->isSameDay($today) && $waktu->jam_mulai < now()->format('H:i:s')) {
                throw new UnprocessableEntityHttpException('Slot jam ini sudah terlewat.');
            }

            // Pastikan jadwal_harian & jadwal_detail tersedia (penting untuk pilihan lintas bulan)
            $detailId = $this->ensureScheduleDetailExists($lapanganId, $tanggal, $waktu);

            // Kunci baris slot terlebih dahulu untuk mencegah race condition / double booking
            $jd = JadwalDetail::with('booking')
                ->where('id', $detailId)
                ->lockForUpdate()
                ->firstOrFail();

            $now = now();
            $expiry = $now->copy()->addMinutes(PricingService::MEMBER_HOLD_MINUTES);

            // Ambil atau buat booking hold member milik user
            $holdBooking = Booking::where('user_id', $user->id)
                ->where('tipe_booking', 'member')
                ->where('status', 'hold')
                ->where('expired_at', '>', $now)
                ->lockForUpdate()
                ->first();

            if ($holdBooking && $holdBooking->lapangan_id !== $lapanganId) {
                throw new UnprocessableEntityHttpException('Anda masih memiliki slot member yang dikunci di lapangan lain. Reset pilihan terlebih dahulu.');
            }

            // Cek apakah slot sudah diambil user lain
            if ($jd->status === 'dibooking') {
                throw new ConflictHttpException('Slot ini sudah dibooking pengguna lain.');
            }

            if ($jd->status === 'hold') {
                $holder = $jd->booking;
                $isActiveHold = $holder && $holder->status === 'hold' && $holder->expired_at && $holder->expired_at->isFuture();

                if ($isActiveHold && $holder->user_id !== $user->id) {
                    throw new ConflictHttpException('Slot ini sedang dikunci oleh pengguna lain.');
                }

                if ($isActiveHold && $holder->user_id === $user->id) {
                    // Sudah di-hold oleh user yang sama — kembalikan status terkini
                    return $this->getActiveHoldPayload($user);
                }

                // Hold lama sudah expired — aman dirilis
                $jd->status = 'tersedia';
                $jd->booking_id = null;
                $jd->save();
            }

            // Cek aturan 1 slot per minggu ISO di antara slot yang sedang di-hold user
            if ($holdBooking) {
                $targetWeekKey = $slotDate->isoWeekYear.'-'.$slotDate->isoWeek;
                $existingHeldDates = JadwalDetail::with('jadwalHarian:id,tanggal')
                    ->where('booking_id', $holdBooking->id)
                    ->where('status', 'hold')
                    ->get();

                foreach ($existingHeldDates as $held) {
                    $heldDate = $held->jadwalHarian?->tanggal;
                    if ($heldDate && ($heldDate->isoWeekYear.'-'.$heldDate->isoWeek) === $targetWeekKey) {
                        throw new UnprocessableEntityHttpException('Sesuai aturan member, Anda hanya boleh memilih 1 jadwal per minggu.');
                    }
                }
            }

            if (! $holdBooking) {
                $holdBooking = Booking::create([
                    'kode_booking' => 'TEMP-'.Str::upper(Str::random(12)),
                    'user_id' => $user->id,
                    'lapangan_id' => $lapanganId,
                    'tipe_booking' => 'member',
                    'tanggal' => $tanggal,
                    'expired_at' => $expiry,
                    'status' => 'hold',
                    'dp_amount' => 0,
                    'total_amount' => 0,
                    'remaining_amount' => 0,
                    'payment_status' => 'belum_bayar',
                ]);

                $holdBooking->kode_booking = $this->pricingService->generateKodeBooking('MMBG', $slotDate, $holdBooking->id);
                $holdBooking->save();
            } else {
                $holdBooking->expired_at = $expiry;
                $holdBooking->save();
            }

            $jd->status = 'hold';
            $jd->booking_id = $holdBooking->id;
            $jd->save();

            return $this->getActiveHoldPayload($user);
        });
    }

    public function unholdSlot(User $user, int $lapanganId, string $tanggal, int $jadwalWaktuId): array
    {
        return DB::transaction(function () use ($user, $lapanganId, $tanggal, $jadwalWaktuId) {
            $harian = JadwalHarian::where('lapangan_id', $lapanganId)
                ->whereDate('tanggal', $tanggal)
                ->first();

            if ($harian) {
                $jd = JadwalDetail::with('booking')
                    ->where('jadwal_harian_id', $harian->id)
                    ->where('jadwal_waktu_id', $jadwalWaktuId)
                    ->lockForUpdate()
                    ->first();

                if ($jd && $jd->status === 'hold' && $jd->booking && $jd->booking->user_id === $user->id && $jd->booking->tipe_booking === 'member') {
                    $bookingId = $jd->booking_id;
                    $jd->status = 'tersedia';
                    $jd->booking_id = null;
                    $jd->save();

                    // Jika tidak ada lagi slot tersisa di hold booking, bersihkan header hold
                    if (! JadwalDetail::where('booking_id', $bookingId)->where('status', 'hold')->exists()) {
                        Booking::where('id', $bookingId)->where('status', 'hold')->delete();
                    }
                }
            }

            return $this->getActiveHoldPayload($user);
        });
    }

    public function resetHold(User $user): int
    {
        return DB::transaction(function () use ($user) {
            $bookings = Booking::where('user_id', $user->id)
                ->where('tipe_booking', 'member')
                ->where('status', 'hold')
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($bookings->isEmpty()) {
                return 0;
            }

            $ids = $bookings->pluck('id')->all();

            JadwalDetail::whereIn('booking_id', $ids)
                ->where('status', 'hold')
                ->update([
                    'status' => 'tersedia',
                    'booking_id' => null,
                ]);

            return Booking::whereIn('id', $ids)->delete();
        });
    }

    /**
     * Submit pendaftaran member final.
     * - Slot diambil dari hold aktif milik user (sudah terkunci).
     * - total_bayar dihitung 100% di backend dari harga_per_jam_member × jumlah sesi.
     */
    public function submitRegistration(
        User $user,
        int $lapanganId,
        int $durasiBulan,
        string $metodePembayaran,
        UploadedFile $buktiFile
    ): array {
        $this->ensureNoBlockingMembership($user);

        $expectedQuota = self::PACKAGE_QUOTAS[$durasiBulan] ?? null;
        if (! $expectedQuota) {
            throw new UnprocessableEntityHttpException('Durasi paket member harus 1, 2, atau 3 bulan.');
        }

        return DB::transaction(function () use ($user, $lapanganId, $durasiBulan, $expectedQuota, $metodePembayaran, $buktiFile) {
            $now = now();
            $holdBooking = Booking::where('user_id', $user->id)
                ->where('tipe_booking', 'member')
                ->where('status', 'hold')
                ->lockForUpdate()
                ->first();

            if (! $holdBooking || ! $holdBooking->expired_at || $holdBooking->expired_at->isPast()) {
                throw new UnprocessableEntityHttpException('Sesi hold member tidak ditemukan atau sudah berakhir (10 menit). Silakan ulangi pemilihan jadwal.');
            }

            if ($holdBooking->lapangan_id !== $lapanganId) {
                throw new UnprocessableEntityHttpException('Lapangan tidak sesuai dengan jadwal yang sedang dikunci.');
            }

            $heldDetails = JadwalDetail::with(['jadwalHarian', 'jadwalWaktu'])
                ->where('booking_id', $holdBooking->id)
                ->where('status', 'hold')
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($heldDetails->count() !== $expectedQuota) {
                throw new UnprocessableEntityHttpException("Paket {$durasiBulan} bulan wajib memilih tepat {$expectedQuota} slot jadwal.");
            }

            // Sort by tanggal + jam_mulai
            $sorted = $heldDetails->sortBy(
                fn (JadwalDetail $jd) => $jd->jadwalHarian->tanggal->toDateString().' '.$jd->jadwalWaktu->jam_mulai
            )->values();

            // Double check aturan 1 slot per minggu ISO
            $seenWeeks = [];
            foreach ($sorted as $jd) {
                $d = $jd->jadwalHarian->tanggal;
                $weekKey = $d->isoWeekYear.'-'.$d->isoWeek;
                if (isset($seenWeeks[$weekKey])) {
                    throw new UnprocessableEntityHttpException('Terdapat lebih dari 1 jadwal dalam minggu yang sama.');
                }
                $seenWeeks[$weekKey] = true;
            }

            $lapangan = Lapangan::where('status', 'aktif')->find($lapanganId);
            if (! $lapangan) {
                throw new UnprocessableEntityHttpException('Lapangan tidak ditemukan atau nonaktif.');
            }

            $hargaPerSesi = (float) $lapangan->harga_per_jam_member;
            $totalBayar = round($hargaPerSesi * $sorted->count(), 2);

            $tglMulai = $sorted->first()->jadwalHarian->tanggal->toDateString();
            $tglAkhir = $sorted->last()->jadwalHarian->tanggal->toDateString();

            $methodDb = $metodePembayaran === 'qris' ? 'qris' : 'bank_transfer';

            $extension = strtolower($buktiFile->getClientOriginalExtension() ?: $buktiFile->extension() ?: 'bin');
            $filename = 'member_'.$user->id.'_'.Str::uuid()->toString().'.'.$extension;
            Storage::disk('local')->putFileAs('bukti_pembayaran', $buktiFile, $filename);

            $member = Member::create([
                'kode_member' => 'TEMP-'.Str::upper(Str::random(10)),
                'user_id' => $user->id,
                'lapangan_id' => $lapanganId,
                'durasi_bulan' => $durasiBulan,
                'tanggal_mulai' => $tglMulai,
                'tanggal_berakhir' => $tglAkhir,
                'bukti_pembayaran' => $filename,
                'method' => $methodDb,
                'total_bayar' => $totalBayar,
                'status' => 'pending',
            ]);
            $member->kode_member = $this->pricingService->generateKodeMember($member->id);
            $member->save();

            foreach ($sorted as $jd) {
                $mj = MemberJadwal::create([
                    'member_id' => $member->id,
                    'lapangan_id' => $lapanganId,
                    'tanggal_booking' => $jd->jadwalHarian->tanggal->toDateString(),
                    'jam_mulai' => $jd->jadwalWaktu->jam_mulai,
                    'jam_selesai' => $jd->jadwalWaktu->jam_selesai,
                    'harga_per_jam_member' => $hargaPerSesi,
                    'jadwal_detail_id' => $jd->id,
                    'status' => 'pending',
                ]);

                $jd->status = 'dibooking';
                $jd->member_jadwal_id = $mj->id;
                $jd->save();
            }

            $holdBooking->tanggal = $tglMulai;
            $holdBooking->total_amount = $totalBayar;
            $holdBooking->remaining_amount = $totalBayar;
            $holdBooking->payment_method = $metodePembayaran;
            $holdBooking->status = 'menunggu';
            $holdBooking->payment_status = 'menunggu_verifikasi';
            $holdBooking->expired_at = null;
            $holdBooking->save();

            return [
                'id' => $member->id,
                'kode_member' => $member->kode_member,
                'lapangan_id' => $lapanganId,
                'nama_lapangan' => $lapangan->nama_lapangan,
                'durasi_bulan' => $durasiBulan,
                'tanggal_mulai' => $tglMulai,
                'tanggal_berakhir' => $tglAkhir,
                'total_bayar' => $totalBayar,
                'status' => $member->status,
                'total_sesi' => $sorted->count(),
            ];
        });
    }

    public function getActiveHoldPayload(User $user): array
    {
        $holdBooking = Booking::with('lapangan:id,nama_lapangan,harga_per_jam_member')
            ->where('user_id', $user->id)
            ->where('tipe_booking', 'member')
            ->where('status', 'hold')
            ->where('expired_at', '>', now())
            ->first();

        if (! $holdBooking) {
            return [
                'lapangan_id' => null,
                'nama_lapangan' => null,
                'expired_at' => null,
                'remaining_seconds' => 0,
                'estimated_total' => 0.0,
                'slots' => [],
            ];
        }

        $slots = JadwalDetail::with(['jadwalHarian:id,tanggal', 'jadwalWaktu:id,jam_mulai,jam_selesai'])
            ->where('booking_id', $holdBooking->id)
            ->where('status', 'hold')
            ->get()
            ->sortBy(fn (JadwalDetail $jd) => $jd->jadwalHarian->tanggal->toDateString().' '.$jd->jadwalWaktu->jam_mulai)
            ->values()
            ->map(fn (JadwalDetail $jd) => [
                'jadwal_detail_id' => $jd->id,
                'jadwal_waktu_id' => $jd->jadwal_waktu_id,
                'tanggal' => $jd->jadwalHarian->tanggal->toDateString(),
                'jam_mulai' => substr($jd->jadwalWaktu->jam_mulai, 0, 5),
                'jam_selesai' => substr($jd->jadwalWaktu->jam_selesai, 0, 5),
                'jam_display' => substr($jd->jadwalWaktu->jam_mulai, 0, 5).' - '.substr($jd->jadwalWaktu->jam_selesai, 0, 5),
            ])->all();

        $hargaPerSesi = (float) ($holdBooking->lapangan?->harga_per_jam_member ?? 0);

        return [
            'lapangan_id' => $holdBooking->lapangan_id,
            'nama_lapangan' => $holdBooking->lapangan?->nama_lapangan,
            'expired_at' => $holdBooking->expired_at?->toIso8601String(),
            'remaining_seconds' => max(0, (int) now()->diffInSeconds($holdBooking->expired_at, false)),
            'estimated_total' => round($hargaPerSesi * count($slots), 2),
            'slots' => $slots,
        ];
    }

    public function ensureScheduleDetailExists(int $lapanganId, string $tanggal, JadwalWaktu $waktu): int
    {
        $hari = self::HARI_MAP[Carbon::createFromFormat('Y-m-d', $tanggal)->format('l')] ?? 'Senin';
        $ops = JamOperasional::where('hari', $hari)->first();

        if ($ops && ($waktu->jam_mulai < $ops->jam_buka || $waktu->jam_selesai > $ops->jam_tutup)) {
            throw new UnprocessableEntityHttpException('Slot berada di luar jam operasional hari '.$hari.'.');
        }

        $harian = JadwalHarian::where('lapangan_id', $lapanganId)
            ->whereDate('tanggal', $tanggal)
            ->first();

        if (! $harian) {
            $harian = JadwalHarian::create([
                'lapangan_id' => $lapanganId,
                'tanggal' => $tanggal,
                'hari' => $hari,
                'status_hari' => 'tersedia',
            ]);
        }

        if ($harian->status_hari !== 'tersedia') {
            throw new UnprocessableEntityHttpException('Jadwal pada tanggal '.$tanggal.' sedang tidak tersedia ('.$harian->status_hari.').');
        }

        $detail = JadwalDetail::firstOrCreate(
            ['jadwal_harian_id' => $harian->id, 'jadwal_waktu_id' => $waktu->id],
            ['status' => 'tersedia']
        );

        return $detail->id;
    }

    private function ensureNoBlockingMembership(User $user): void
    {
        $blocking = Member::where('user_id', $user->id)
            ->where(function ($q) {
                $q->where('status', 'pending')
                    ->orWhere(function ($q2) {
                        $q2->where('status', 'aktif')
                            ->whereDate('tanggal_berakhir', '>=', now()->toDateString());
                    });
            })
            ->latest('id')
            ->first();

        if ($blocking?->status === 'aktif') {
            throw new UnprocessableEntityHttpException('Membership Anda masih aktif hingga '.$blocking->tanggal_berakhir->format('d/m/Y').'.');
        }

        if ($blocking?->status === 'pending') {
            throw new UnprocessableEntityHttpException('Pendaftaran membership Anda sebelumnya masih menunggu verifikasi Admin.');
        }
    }
}
