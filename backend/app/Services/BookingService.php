<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\BookingProduk;
use App\Models\DetailBooking;
use App\Models\JadwalDetail;
use App\Models\JadwalHarian;
use App\Models\Lapangan;
use App\Models\Pembayaran;
use App\Models\Produk;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

class BookingService
{
    public function __construct(
        private readonly PricingService $pricingService,
    ) {}

    /**
     * Kunci 1 slot reguler langsung saat user mengklik jam di halaman /lapangan.
     * - DB::transaction() + lockForUpdate() sehingga user lain langsung mendapat 409 Conflict.
     * - Hold berdurasi 7 menit dan otomatis dikelompokkan per (lapangan_id, tanggal).
     * - Harga SELALU dibaca dari lapangans.harga_per_jam di backend.
     *
     * @return array<string, mixed>
     */
    public function holdSlot(User $user, int $lapanganId, string $tanggal, int $jadwalWaktuId): array
    {
        $today = Carbon::today();
        $maxDate = $today->copy()->addDays(PricingService::REGULAR_MAX_DAYS_AHEAD);
        $slotDate = Carbon::createFromFormat('Y-m-d', $tanggal)->startOfDay();

        if ($slotDate->lt($today) || $slotDate->gt($maxDate)) {
            throw new UnprocessableEntityHttpException('Tanggal booking reguler harus antara hari ini sampai 7 hari ke depan.');
        }

        return DB::transaction(function () use ($user, $lapanganId, $tanggal, $jadwalWaktuId, $slotDate, $today) {
            $lapangan = Lapangan::where('status', 'aktif')->find($lapanganId);
            if (! $lapangan) {
                throw new UnprocessableEntityHttpException('Lapangan tidak ditemukan atau sedang nonaktif.');
            }

            $harian = JadwalHarian::where('lapangan_id', $lapanganId)
                ->whereDate('tanggal', $tanggal)
                ->first();

            if (! $harian || $harian->status_hari !== 'tersedia') {
                throw new UnprocessableEntityHttpException("Jadwal pada tanggal {$tanggal} tidak tersedia.");
            }

            $detailId = JadwalDetail::where('jadwal_harian_id', $harian->id)
                ->where('jadwal_waktu_id', $jadwalWaktuId)
                ->value('id');

            if (! $detailId) {
                throw new UnprocessableEntityHttpException('Slot waktu tidak ditemukan untuk lapangan/tanggal tersebut.');
            }

            /** @var JadwalDetail $jd */
            $jd = JadwalDetail::with(['jadwalWaktu', 'booking'])
                ->where('id', $detailId)
                ->lockForUpdate()
                ->firstOrFail();

            $now = now();
            $expiry = $now->copy()->addMinutes(PricingService::REGULAR_HOLD_MINUTES);
            $jamLabel = substr($jd->jadwalWaktu->jam_mulai, 0, 5).' - '.substr($jd->jadwalWaktu->jam_selesai, 0, 5);

            if ($slotDate->isSameDay($today) && $jd->jadwalWaktu->jam_mulai < $now->format('H:i:s')) {
                throw new UnprocessableEntityHttpException("Slot jam {$jamLabel} sudah terlewat.");
            }

            if ($jd->status === 'dibooking') {
                throw new ConflictHttpException("Maaf, slot jam {$jamLabel} di {$lapangan->nama_lapangan} sudah dibooking pengguna lain.");
            }

            if ($jd->status === 'hold') {
                $holder = $jd->booking;
                $isActiveHold = $holder && $holder->status === 'hold' && $holder->expired_at && $holder->expired_at->isFuture();

                if ($isActiveHold && $holder->user_id !== $user->id) {
                    throw new ConflictHttpException("Maaf, slot jam {$jamLabel} di {$lapangan->nama_lapangan} sedang dikunci pengguna lain.");
                }

                if ($isActiveHold && $holder->user_id === $user->id && $holder->tipe_booking === 'reguler') {
                    // Sudah di-hold oleh user yang sama — kembalikan state hold terkini
                    return $this->getActiveHold($user);
                }

                if ($isActiveHold && $holder->user_id === $user->id && $holder->tipe_booking === 'member') {
                    throw new ConflictHttpException('Slot ini sedang Anda kunci di keranjang Membership.');
                }

                // Hold lama sudah expired — aman dirilis
                $jd->status = 'tersedia';
                $jd->booking_id = null;
                $jd->save();
            }

            $hargaPerJam = (float) $lapangan->harga_per_jam;

            $holdBooking = Booking::where('user_id', $user->id)
                ->where('tipe_booking', 'reguler')
                ->where('status', 'hold')
                ->where('lapangan_id', $lapanganId)
                ->whereDate('tanggal', $tanggal)
                ->where('expired_at', '>', $now)
                ->lockForUpdate()
                ->first();

            if (! $holdBooking) {
                $holdBooking = Booking::create([
                    'kode_booking' => 'TEMP-'.Str::upper(Str::random(12)),
                    'user_id' => $user->id,
                    'lapangan_id' => $lapanganId,
                    'tipe_booking' => 'reguler',
                    'tanggal' => $tanggal,
                    'expired_at' => $expiry,
                    'status' => 'hold',
                    'dp_amount' => 0,
                    'total_amount' => 0,
                    'remaining_amount' => 0,
                    'payment_status' => 'belum_bayar',
                ]);

                $holdBooking->kode_booking = $this->pricingService->generateKodeBooking('RGLR', $slotDate, $holdBooking->id);
                $holdBooking->save();
            }

            DetailBooking::firstOrCreate(
                ['booking_id' => $holdBooking->id, 'jadwal_waktu_id' => $jadwalWaktuId],
                ['harga' => $hargaPerJam, 'status' => 'aktif']
            );

            $jd->status = 'hold';
            $jd->booking_id = $holdBooking->id;
            $jd->save();

            // Perbarui timer seluruh hold aktif user agar sinkron 7 menit sejak klik terakhir
            Booking::where('user_id', $user->id)
                ->where('tipe_booking', 'reguler')
                ->where('status', 'hold')
                ->where('expired_at', '>', $now)
                ->update(['expired_at' => $expiry]);

            $holdBooking->expired_at = $expiry;
            $totalBooking = round((float) DetailBooking::where('booking_id', $holdBooking->id)->where('status', 'aktif')->sum('harga'), 2);
            $holdBooking->total_amount = $totalBooking;
            $holdBooking->remaining_amount = $totalBooking;
            $holdBooking->save();

            return $this->getActiveHold($user);
        });
    }

    /**
     * Lepas 1 slot reguler yang sedang di-hold user sendiri.
     *
     * @return array<string, mixed>
     */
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

                if (
                    $jd
                    && $jd->status === 'hold'
                    && $jd->booking
                    && $jd->booking->user_id === $user->id
                    && $jd->booking->tipe_booking === 'reguler'
                    && $jd->booking->status === 'hold'
                ) {
                    $bookingId = $jd->booking_id;
                    $jd->status = 'tersedia';
                    $jd->booking_id = null;
                    $jd->save();

                    DetailBooking::where('booking_id', $bookingId)
                        ->where('jadwal_waktu_id', $jadwalWaktuId)
                        ->delete();

                    $remainingCount = DetailBooking::where('booking_id', $bookingId)->where('status', 'aktif')->count();
                    if ($remainingCount === 0) {
                        Booking::where('id', $bookingId)->where('status', 'hold')->delete();
                    } else {
                        $newTotal = round((float) DetailBooking::where('booking_id', $bookingId)->where('status', 'aktif')->sum('harga'), 2);
                        Booking::where('id', $bookingId)->update([
                            'total_amount' => $newTotal,
                            'remaining_amount' => $newTotal,
                        ]);
                    }
                }
            }

            return $this->getActiveHold($user);
        });
    }

    /**
     * Checkout keranjang slot reguler.
     * - Wajib DB::transaction() + lockForUpdate() pada baris jadwal_details (urut id untuk cegah deadlock).
     * - Kompatibel dengan slot yang sudah dikunci per klik oleh user yang sama.
     * - Harga SELALU dibaca dari tabel lapangans di database, bukan dari input client.
     *
     * @param  array<int, array{lapangan_id: int, tanggal: string, jadwal_waktu_id: int}>  $items
     * @return array<string, mixed>
     */
    public function checkout(User $user, array $items): array
    {
        if (empty($items)) {
            throw new UnprocessableEntityHttpException('Keranjang booking tidak boleh kosong.');
        }

        // Cek duplikat item di dalam satu request
        $seenKeys = [];
        $today = Carbon::today();
        $maxDate = $today->copy()->addDays(PricingService::REGULAR_MAX_DAYS_AHEAD);

        foreach ($items as $item) {
            $key = "{$item['lapangan_id']}|{$item['tanggal']}|{$item['jadwal_waktu_id']}";
            if (isset($seenKeys[$key])) {
                throw new UnprocessableEntityHttpException('Terdapat slot duplikat di dalam permintaan checkout.');
            }
            $seenKeys[$key] = true;

            $tgl = Carbon::createFromFormat('Y-m-d', $item['tanggal'])->startOfDay();
            if ($tgl->lt($today) || $tgl->gt($maxDate)) {
                throw new UnprocessableEntityHttpException('Tanggal booking reguler harus antara hari ini sampai 7 hari ke depan.');
            }
        }

        return DB::transaction(function () use ($user, $items, $today) {
            $now = now();
            $expiredAt = $now->copy()->addMinutes(PricingService::REGULAR_HOLD_MINUTES);
            $currentTime = $now->format('H:i:s');

            // Ambil ID jadwal_harian yang relevan
            $lapanganIds = collect($items)->pluck('lapangan_id')->unique()->values();
            $lapangans = Lapangan::whereIn('id', $lapanganIds)->where('status', 'aktif')->get()->keyBy('id');

            if ($lapangans->count() !== $lapanganIds->count()) {
                throw new UnprocessableEntityHttpException('Salah satu lapangan tidak ditemukan atau sedang nonaktif.');
            }

            // Cari jadwal_detail ID untuk setiap item
            $resolved = [];
            foreach ($items as $item) {
                $harian = JadwalHarian::where('lapangan_id', $item['lapangan_id'])
                    ->whereDate('tanggal', $item['tanggal'])
                    ->first();

                if (! $harian || $harian->status_hari !== 'tersedia') {
                    throw new UnprocessableEntityHttpException("Jadwal pada tanggal {$item['tanggal']} tidak tersedia.");
                }

                $detailId = JadwalDetail::where('jadwal_harian_id', $harian->id)
                    ->where('jadwal_waktu_id', $item['jadwal_waktu_id'])
                    ->value('id');

                if (! $detailId) {
                    throw new UnprocessableEntityHttpException('Slot waktu tidak ditemukan untuk lapangan/tanggal tersebut.');
                }

                $resolved[] = [
                    'lapangan_id' => (int) $item['lapangan_id'],
                    'tanggal' => $item['tanggal'],
                    'jadwal_waktu_id' => (int) $item['jadwal_waktu_id'],
                    'jadwal_detail_id' => (int) $detailId,
                ];
            }

            // Kunci semua baris jadwal_details secara terurut (cegah deadlock & double booking!)
            $detailIds = collect($resolved)->pluck('jadwal_detail_id')->sort()->values()->all();
            $lockedDetails = JadwalDetail::with(['jadwalWaktu', 'booking'])
                ->whereIn('id', $detailIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            // Validasi ketersediaan slot setelah dikunci
            foreach ($resolved as $entry) {
                /** @var JadwalDetail|null $jd */
                $jd = $lockedDetails->get($entry['jadwal_detail_id']);
                if (! $jd) {
                    throw new ConflictHttpException('Slot jadwal tidak lagi tersedia.');
                }

                $slotDate = Carbon::createFromFormat('Y-m-d', $entry['tanggal'])->startOfDay();
                if ($slotDate->isSameDay($today) && $jd->jadwalWaktu->jam_mulai < $currentTime) {
                    $jam = substr($jd->jadwalWaktu->jam_mulai, 0, 5).' - '.substr($jd->jadwalWaktu->jam_selesai, 0, 5);
                    throw new UnprocessableEntityHttpException("Slot jam {$jam} sudah terlewat.");
                }

                $jamLabel = substr($jd->jadwalWaktu->jam_mulai, 0, 5).' - '.substr($jd->jadwalWaktu->jam_selesai, 0, 5);
                $namaLap = $lapangans->get($entry['lapangan_id'])->nama_lapangan;

                if ($jd->status === 'dibooking') {
                    throw new ConflictHttpException("Maaf, slot jam {$jamLabel} di {$namaLap} baru saja diambil pengguna lain.");
                }

                if ($jd->status === 'hold') {
                    $holder = $jd->booking;
                    $isActiveHold = $holder && $holder->status === 'hold' && $holder->expired_at && $holder->expired_at->isFuture();

                    if ($isActiveHold && $holder->user_id !== $user->id) {
                        throw new ConflictHttpException("Maaf, slot jam {$jamLabel} di {$namaLap} sedang dipesan pengguna lain.");
                    }

                    if ($isActiveHold && $holder->user_id === $user->id && $holder->tipe_booking === 'member') {
                        throw new ConflictHttpException("Slot jam {$jamLabel} di {$namaLap} sedang Anda kunci di keranjang Membership.");
                    }

                    // Jika slot sudah di-hold user sendiri (reguler), lepaskan sementara agar dikelompokkan rapi di bawah
                    if ($isActiveHold && $holder->user_id === $user->id && $holder->tipe_booking === 'reguler') {
                        DetailBooking::where('booking_id', $holder->id)
                            ->where('jadwal_waktu_id', $entry['jadwal_waktu_id'])
                            ->delete();

                        if (! DetailBooking::where('booking_id', $holder->id)->exists()) {
                            Booking::where('id', $holder->id)->where('status', 'hold')->delete();
                        } else {
                            $remainingTotal = round((float) DetailBooking::where('booking_id', $holder->id)->where('status', 'aktif')->sum('harga'), 2);
                            Booking::where('id', $holder->id)->update([
                                'total_amount' => $remainingTotal,
                                'remaining_amount' => $remainingTotal,
                            ]);
                        }
                    }

                    $jd->status = 'tersedia';
                    $jd->booking_id = null;
                    $jd->save();
                }
            }

            // Kelompokkan per lapangan + tanggal (1 booking per lapangan jika tanggal sama)
            $grouped = collect($resolved)->groupBy(fn (array $r) => $r['lapangan_id'].'|'.$r['tanggal']);
            $createdBookings = [];
            $grandTotalSewa = 0.0;

            foreach ($grouped as $groupItems) {
                $first = $groupItems->first();
                $lapangan = $lapangans->get($first['lapangan_id']);
                $hargaPerJam = (float) $lapangan->harga_per_jam;
                $subtotalLapangan = round($hargaPerJam * $groupItems->count(), 2);
                $grandTotalSewa += $subtotalLapangan;

                $booking = Booking::create([
                    'kode_booking' => 'TEMP-'.Str::upper(Str::random(12)),
                    'user_id' => $user->id,
                    'lapangan_id' => $lapangan->id,
                    'tipe_booking' => 'reguler',
                    'tanggal' => $first['tanggal'],
                    'expired_at' => $expiredAt,
                    'status' => 'hold',
                    'dp_amount' => 0,
                    'total_amount' => $subtotalLapangan,
                    'remaining_amount' => $subtotalLapangan,
                    'payment_status' => 'belum_bayar',
                ]);

                $booking->kode_booking = $this->pricingService->generateKodeBooking(
                    'RGLR',
                    Carbon::createFromFormat('Y-m-d', $first['tanggal']),
                    $booking->id
                );
                $booking->save();

                $slotsOutput = [];
                foreach ($groupItems as $entry) {
                    $jd = $lockedDetails->get($entry['jadwal_detail_id']);

                    DetailBooking::create([
                        'booking_id' => $booking->id,
                        'jadwal_waktu_id' => $entry['jadwal_waktu_id'],
                        'harga' => $hargaPerJam,
                        'status' => 'aktif',
                    ]);

                    $jd->status = 'hold';
                    $jd->booking_id = $booking->id;
                    $jd->save();

                    $slotsOutput[] = [
                        'jadwal_detail_id' => $jd->id,
                        'jadwal_waktu_id' => $entry['jadwal_waktu_id'],
                        'jam' => substr($jd->jadwalWaktu->jam_mulai, 0, 5).' - '.substr($jd->jadwalWaktu->jam_selesai, 0, 5),
                        'harga' => $hargaPerJam,
                    ];
                }

                $createdBookings[] = [
                    'id' => $booking->id,
                    'kode_booking' => $booking->kode_booking,
                    'lapangan_id' => $lapangan->id,
                    'nama_lapangan' => $lapangan->nama_lapangan,
                    'tanggal' => $booking->tanggal->toDateString(),
                    'total_amount' => $subtotalLapangan,
                    'status' => $booking->status,
                    'expired_at' => $expiredAt->toIso8601String(),
                    'slots' => $slotsOutput,
                ];
            }

            return [
                'bookings' => $createdBookings,
                'grand_total_sewa' => round($grandTotalSewa, 2),
                'dp_percentage' => PricingService::DP_PERCENT,
                'hold_minutes' => PricingService::REGULAR_HOLD_MINUTES,
                'expired_at' => $expiredAt->toIso8601String(),
            ];
        });
    }

    /**
     * Ambil booking hold reguler aktif milik user.
     */
    public function getActiveHold(User $user): array
    {
        $bookings = Booking::with(['lapangan', 'details.jadwalWaktu'])
            ->where('user_id', $user->id)
            ->where('tipe_booking', 'reguler')
            ->where('status', 'hold')
            ->where('expired_at', '>', now())
            ->orderBy('id')
            ->get();

        if ($bookings->isEmpty()) {
            return [
                'bookings' => [],
                'grand_total_sewa' => 0.0,
                'expired_at' => null,
                'remaining_seconds' => 0,
            ];
        }

        $earliestExpiry = $bookings->min('expired_at');
        $remaining = max(0, (int) now()->diffInSeconds($earliestExpiry, false));

        $mapped = $bookings->map(function (Booking $b) {
            return [
                'id' => $b->id,
                'kode_booking' => $b->kode_booking,
                'lapangan_id' => $b->lapangan_id,
                'nama_lapangan' => $b->lapangan?->nama_lapangan,
                'tanggal' => $b->tanggal->toDateString(),
                'total_amount' => (float) $b->total_amount,
                'status' => $b->status,
                'expired_at' => $b->expired_at?->toIso8601String(),
                'slots' => $b->details->map(fn (DetailBooking $d) => [
                    'detail_booking_id' => $d->id,
                    'jadwal_waktu_id' => $d->jadwal_waktu_id,
                    'jam' => substr($d->jadwalWaktu->jam_mulai, 0, 5).' - '.substr($d->jadwalWaktu->jam_selesai, 0, 5),
                    'harga' => (float) $d->harga,
                ])->all(),
            ];
        })->all();

        return [
            'bookings' => $mapped,
            'grand_total_sewa' => round((float) $bookings->sum('total_amount'), 2),
            'dp_percentage' => PricingService::DP_PERCENT,
            'expired_at' => $earliestExpiry?->toIso8601String(),
            'remaining_seconds' => $remaining,
        ];
    }

    /**
     * Batalkan hold milik user saja & lepas slot kembali menjadi 'tersedia'.
     *
     * @param  array<int>|null  $bookingIds
     */
    public function cancelHold(User $user, ?array $bookingIds = null): int
    {
        return DB::transaction(function () use ($user, $bookingIds) {
            $query = Booking::where('user_id', $user->id)
                ->where('tipe_booking', 'reguler')
                ->where('status', 'hold');

            if (! empty($bookingIds)) {
                $query->whereIn('id', $bookingIds);
            }

            $bookings = $query->orderBy('id')->lockForUpdate()->get();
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
     * Submit pembayaran hold reguler + produk tambahan (opsional).
     * Semua harga produk, grand total, dan nominal DP 50% / lunas dihitung di backend.
     *
     * @param  array<int>  $bookingIds
     * @param  array<int, array{produk_id: int, qty: int}>  $produkItems
     * @return array<string, mixed>
     */
    public function submitHoldPayment(
        User $user,
        array $bookingIds,
        array $produkItems,
        string $metodePembayaran,
        string $paymentType,
        UploadedFile $buktiFile
    ): array {
        $bookingIds = array_values(array_unique(array_map('intval', $bookingIds)));
        sort($bookingIds);

        return DB::transaction(function () use ($user, $bookingIds, $produkItems, $metodePembayaran, $paymentType, $buktiFile) {
            /** @var Collection<int, Booking> $bookings */
            $bookings = Booking::with('details')
                ->whereIn('id', $bookingIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($bookings->count() !== count($bookingIds)) {
                throw new UnprocessableEntityHttpException('Salah satu booking tidak ditemukan.');
            }

            foreach ($bookings as $booking) {
                if ($booking->user_id !== $user->id) {
                    throw new AccessDeniedHttpException('Anda tidak berhak membayar booking milik pengguna lain.');
                }

                if ($booking->status !== 'hold' || $booking->tipe_booking !== 'reguler') {
                    throw new UnprocessableEntityHttpException("Booking {$booking->kode_booking} tidak lagi dalam status hold.");
                }

                if (! $booking->expired_at || $booking->expired_at->isPast()) {
                    throw new UnprocessableEntityHttpException('Batas waktu pembayaran 7 menit telah berakhir. Silakan ulangi pemesanan.');
                }
            }

            // Validasi & hitung produk tambahan dari database (cegah price tampering!)
            $produkSubtotal = 0.0;
            $produkSnapshots = [];

            if (! empty($produkItems)) {
                $groupedQty = [];
                foreach ($produkItems as $item) {
                    $pid = (int) $item['produk_id'];
                    $qty = max(1, (int) $item['qty']);
                    $groupedQty[$pid] = ($groupedQty[$pid] ?? 0) + $qty;
                }

                $produks = Produk::whereIn('id', array_keys($groupedQty))
                    ->where('status', 'aktif')
                    ->get()
                    ->keyBy('id');

                if ($produks->count() !== count($groupedQty)) {
                    throw new UnprocessableEntityHttpException('Salah satu produk tambahan tidak ditemukan atau nonaktif.');
                }

                foreach ($groupedQty as $pid => $qty) {
                    $produk = $produks->get($pid);
                    $hargaSatuan = (float) $produk->harga;
                    $subtotal = round($hargaSatuan * $qty, 2);
                    $produkSubtotal += $subtotal;

                    $produkSnapshots[] = [
                        'produk_id' => $produk->id,
                        'nama_produk_snapshot' => $produk->nama_produk,
                        'harga_satuan' => $hargaSatuan,
                        'qty' => $qty,
                        'subtotal' => $subtotal,
                    ];
                }
            }

            $totalSewa = round((float) $bookings->sum(fn (Booking $b) => (float) $b->details->sum('harga')), 2);
            $totals = $this->pricingService->calculateTotals($totalSewa, $produkSubtotal);
            $paymentAmountTotal = $this->pricingService->calculatePaymentAmount($totals['grand_total'], $paymentType);

            // Simpan file bukti transfer di disk privat (nama UUID acak)
            $extension = strtolower($buktiFile->getClientOriginalExtension() ?: $buktiFile->extension() ?: 'bin');
            $filename = 'bukti_'.$bookings->first()->id.'_'.Str::uuid()->toString().'.'.$extension;
            Storage::disk('local')->putFileAs('bukti_pembayaran', $buktiFile, $filename);

            $tipePembayaran = $paymentType === 'lunas' ? 'Pelunasan' : 'DP';
            $allocatedSoFar = 0.0;
            $lastIndex = $bookings->count() - 1;

            foreach ($bookings->values() as $idx => $booking) {
                $bookingSewa = round((float) $booking->details->sum('harga'), 2);
                $bookingTotal = $idx === 0 ? round($bookingSewa + $produkSubtotal, 2) : $bookingSewa;

                if ($idx === 0 && ! empty($produkSnapshots)) {
                    foreach ($produkSnapshots as $snap) {
                        BookingProduk::create([
                            'booking_id' => $booking->id,
                            ...$snap,
                        ]);
                    }
                }

                // Alokasi proporsional agar jumlah semua pembayaran tepat sama dengan paymentAmountTotal
                if ($idx === $lastIndex) {
                    $amountForBooking = round($paymentAmountTotal - $allocatedSoFar, 2);
                } else {
                    $ratio = $totals['grand_total'] > 0 ? ($bookingTotal / $totals['grand_total']) : 0;
                    $amountForBooking = round($paymentAmountTotal * $ratio, 2);
                    $allocatedSoFar += $amountForBooking;
                }

                Pembayaran::create([
                    'booking_id' => $booking->id,
                    'tipe' => $tipePembayaran,
                    'bukti_pembayaran' => $filename,
                    'amount' => $amountForBooking,
                    'method' => $metodePembayaran,
                    'status_verifikasi' => 'menunggu',
                ]);

                $booking->total_amount = $bookingTotal;
                $booking->remaining_amount = $bookingTotal;
                $booking->status = 'menunggu';
                $booking->payment_status = 'menunggu_verifikasi';
                $booking->payment_method = $metodePembayaran;
                $booking->expired_at = null;
                $booking->save();

                JadwalDetail::where('booking_id', $booking->id)
                    ->update(['status' => 'dibooking']);
            }

            return [
                'booking_ids' => $bookings->pluck('id')->all(),
                'total_sewa' => $totals['total_sewa'],
                'total_produk' => $totals['total_produk'],
                'grand_total' => $totals['grand_total'],
                'payment_type' => $paymentType,
                'metode_pembayaran' => $metodePembayaran,
                'amount_submitted' => $paymentAmountTotal,
                'remaining_estimate' => round($totals['grand_total'] - $paymentAmountTotal, 2),
                'payment_status' => 'menunggu_verifikasi',
                'produk' => $produkSnapshots,
            ];
        });
    }
}
