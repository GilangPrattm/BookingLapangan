<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\BookingProduk;
use App\Models\DetailBooking;
use App\Models\HistoryUbahJadwal;
use App\Models\JadwalDetail;
use App\Models\JadwalHarian;
use App\Models\JadwalWaktu;
use App\Models\Lapangan;
use App\Models\Pembayaran;
use App\Models\Produk;
use App\Models\User;
use App\Services\KeuanganService;
use App\Services\PricingService;
use App\Support\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

class AdminBookingController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly PricingService $pricingService,
        private readonly KeuanganService $keuanganService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Booking::with(['user:id,nama,username,no_hp', 'lapangan:id,nama_lapangan', 'details.jadwalWaktu'])
            ->where('status', '!=', 'hold')
            ->latest('id');

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }
        if ($request->filled('tipe_booking')) {
            $query->where('tipe_booking', $request->input('tipe_booking'));
        }
        if ($request->filled('tanggal')) {
            $query->whereDate('tanggal', $request->input('tanggal'));
        }
        if ($request->filled('q')) {
            $q = trim((string) $request->input('q'));
            $query->where(function ($sub) use ($q) {
                $sub->where('kode_booking', 'like', "%{$q}%")
                    ->orWhereHas('user', fn ($u) => $u->where('nama', 'like', "%{$q}%")->orWhere('username', 'like', "%{$q}%"));
            });
        }

        $perPage = min(100, max(5, (int) ($request->integer('per_page') ?: 15)));
        $paginator = $query->paginate($perPage);

        $data = collect($paginator->items())->map(fn (Booking $b) => [
            'id' => $b->id,
            'kode_booking' => $b->kode_booking,
            'tipe_booking' => $b->tipe_booking,
            'user' => $b->user ? [
                'id' => $b->user->id,
                'nama' => $b->user->nama,
                'username' => $b->user->username,
                'no_hp' => $b->user->no_hp,
            ] : null,
            'nama_lapangan' => $b->lapangan?->nama_lapangan,
            'tanggal' => $b->tanggal?->toDateString(),
            'status' => $b->status,
            'payment_status' => $b->payment_status,
            'payment_method' => $b->payment_method,
            'dp_amount' => (float) $b->dp_amount,
            'total_amount' => (float) $b->total_amount,
            'remaining_amount' => (float) $b->remaining_amount,
            'total_sesi' => $b->details->where('status', 'aktif')->count(),
            'created_at' => $b->created_at?->toIso8601String(),
        ])->all();

        $summary = [
            'total_booking' => Booking::where('status', '!=', 'hold')->count(),
            'menunggu' => Booking::where('status', 'menunggu')->count(),
            'belum_lunas' => Booking::where('status', 'belum_lunas')->count(),
            'disetujui' => Booking::where('status', 'disetujui')->count(),
            'selesai' => Booking::where('status', 'selesai')->count(),
        ];

        return $this->paginatedResponse($paginator, $data, 'Berhasil memuat daftar booking.', ['summary' => $summary]);
    }

    public function show(int $id): JsonResponse
    {
        $booking = Booking::with([
            'user:id,nama,username,email,no_hp',
            'lapangan:id,nama_lapangan,tipe,harga_per_jam',
            'details.jadwalWaktu',
            'details.pembatalan',
            'bookingProduks',
            'pembayarans',
        ])->findOrFail($id);

        return $this->successResponse($this->formatBookingDetail($booking), 'Berhasil memuat detail booking.');
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $booking = Booking::findOrFail($id);

        $validated = $request->validate([
            'status' => ['required', Rule::in(['menunggu', 'belum_lunas', 'disetujui', 'selesai', 'ditolak', 'dibatalkan'])],
            'alasan_penolakan' => ['nullable', 'string', 'max:500'],
        ]);

        DB::transaction(function () use ($booking, $validated, $request) {
            $booking->status = $validated['status'];
            if (array_key_exists('alasan_penolakan', $validated)) {
                $booking->alasan_penolakan = $validated['alasan_penolakan'];
            }
            if (in_array($validated['status'], ['disetujui', 'selesai'], true) && ! $booking->approved_by) {
                $booking->approved_by = $request->user()->id;
                $booking->approved_at = now();
            }
            $booking->save();

            if (in_array($validated['status'], ['ditolak', 'dibatalkan'], true)) {
                JadwalDetail::where('booking_id', $booking->id)->update([
                    'status' => 'tersedia',
                    'booking_id' => null,
                ]);
                $booking->payment_status = 'dibatalkan';
                $booking->save();
            }
        });

        return $this->successResponse($this->formatBookingDetail($booking->fresh([
            'user:id,nama,username,email,no_hp',
            'lapangan:id,nama_lapangan,tipe,harga_per_jam',
            'details.jadwalWaktu',
            'details.pembatalan',
            'bookingProduks',
            'pembayarans',
        ])), 'Status booking berhasil diperbarui.');
    }

    /**
     * Booking walk-in oleh admin:
     * - Wajib slot berurutan (consecutive 1-hour slots).
     * - DB::transaction() + lockForUpdate().
     * - Harga & produk dihitung di backend.
     * - Otomatis lunas tunai & tercatat 1 entri di keuangans.
     */
    public function walkIn(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
            'lapangan_id' => ['required', 'integer', 'exists:lapangans,id'],
            'tanggal' => ['required', 'date_format:Y-m-d'],
            'jadwal_waktu_ids' => ['required', 'array', 'min:1'],
            'jadwal_waktu_ids.*' => ['required', 'integer', 'distinct', 'exists:jadwal_waktus,id'],
            'produk' => ['nullable', 'array'],
            'produk.*.produk_id' => ['required_with:produk', 'integer', 'exists:produks,id'],
            'produk.*.qty' => ['required_with:produk', 'integer', 'min:1', 'max:100'],
            'method' => ['sometimes', Rule::in(['tunai', 'qris', 'bank_transfer'])],
        ]);

        $admin = $request->user();
        $method = $validated['method'] ?? 'tunai';

        $booking = DB::transaction(function () use ($validated, $admin, $method) {
            $lapangan = Lapangan::where('status', 'aktif')->find($validated['lapangan_id']);
            if (! $lapangan) {
                throw new UnprocessableEntityHttpException('Lapangan tidak ditemukan atau sedang nonaktif.');
            }

            $harian = JadwalHarian::where('lapangan_id', $lapangan->id)
                ->whereDate('tanggal', $validated['tanggal'])
                ->first();

            if (! $harian || $harian->status_hari !== 'tersedia') {
                throw new UnprocessableEntityHttpException('Jadwal harian untuk tanggal tersebut tidak tersedia.');
            }

            $waktus = JadwalWaktu::where('lapangan_id', $lapangan->id)
                ->whereIn('id', $validated['jadwal_waktu_ids'])
                ->orderBy('jam_mulai')
                ->get();

            if ($waktus->count() !== count($validated['jadwal_waktu_ids'])) {
                throw new UnprocessableEntityHttpException('Terdapat slot waktu yang tidak sesuai dengan lapangan dipilih.');
            }

            // Validasi slot WAJIB berurutan (consecutive)
            for ($i = 1; $i < $waktus->count(); $i++) {
                if ($waktus[$i - 1]->jam_selesai !== $waktus[$i]->jam_mulai) {
                    throw new UnprocessableEntityHttpException('Slot jam walk-in wajib berurutan tanpa jeda.');
                }
            }

            $detailIds = JadwalDetail::where('jadwal_harian_id', $harian->id)
                ->whereIn('jadwal_waktu_id', $waktus->pluck('id'))
                ->orderBy('id')
                ->pluck('id')
                ->all();

            if (count($detailIds) !== $waktus->count()) {
                throw new UnprocessableEntityHttpException('Salah satu slot waktu belum disinkronisasi.');
            }

            $lockedDetails = JadwalDetail::with(['booking', 'jadwalWaktu'])
                ->whereIn('id', $detailIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('jadwal_waktu_id');

            foreach ($waktus as $w) {
                $jd = $lockedDetails->get($w->id);
                if (! $jd) {
                    throw new ConflictHttpException('Slot tidak tersedia.');
                }
                if ($jd->status === 'dibooking') {
                    throw new ConflictHttpException('Slot jam '.substr($w->jam_mulai, 0, 5).' - '.substr($w->jam_selesai, 0, 5).' sudah dibooking.');
                }
                if ($jd->status === 'hold') {
                    $holder = $jd->booking;
                    $activeHold = $holder && $holder->status === 'hold' && $holder->expired_at && $holder->expired_at->isFuture();
                    if ($activeHold) {
                        throw new ConflictHttpException('Slot jam '.substr($w->jam_mulai, 0, 5).' sedang dikunci pengguna lain.');
                    }
                    $jd->status = 'tersedia';
                    $jd->booking_id = null;
                    $jd->save();
                }
            }

            // Hitung produk tambahan dari DB
            $produkSubtotal = 0.0;
            $produkSnapshots = [];
            if (! empty($validated['produk'])) {
                $groupedQty = [];
                foreach ($validated['produk'] as $item) {
                    $pid = (int) $item['produk_id'];
                    $groupedQty[$pid] = ($groupedQty[$pid] ?? 0) + (int) $item['qty'];
                }

                $produks = Produk::whereIn('id', array_keys($groupedQty))->where('status', 'aktif')->get()->keyBy('id');
                if ($produks->count() !== count($groupedQty)) {
                    throw new UnprocessableEntityHttpException('Salah satu produk tidak ditemukan atau nonaktif.');
                }

                foreach ($groupedQty as $pid => $qty) {
                    $p = $produks->get($pid);
                    $hargaSatuan = (float) $p->harga;
                    $subtotal = round($hargaSatuan * $qty, 2);
                    $produkSubtotal += $subtotal;
                    $produkSnapshots[] = [
                        'produk_id' => $p->id,
                        'nama_produk_snapshot' => $p->nama_produk,
                        'harga_satuan' => $hargaSatuan,
                        'qty' => $qty,
                        'subtotal' => $subtotal,
                    ];
                }
            }

            $hargaPerJam = (float) $lapangan->harga_per_jam;
            $totalSewa = round($hargaPerJam * $waktus->count(), 2);
            $grandTotal = round($totalSewa + $produkSubtotal, 2);

            $userId = $validated['user_id'] ?? $admin->id;

            $booking = Booking::create([
                'kode_booking' => 'TEMP-'.Str::upper(Str::random(12)),
                'user_id' => $userId,
                'lapangan_id' => $lapangan->id,
                'tipe_booking' => 'manual',
                'tanggal' => $validated['tanggal'],
                'status' => 'disetujui',
                'dp_amount' => 0,
                'total_amount' => $grandTotal,
                'remaining_amount' => 0,
                'payment_status' => 'lunas',
                'payment_method' => $method,
                'approved_by' => $admin->id,
                'approved_at' => now(),
            ]);
            $booking->kode_booking = $this->pricingService->generateKodeBooking(
                'WLKN',
                Carbon::createFromFormat('Y-m-d', $validated['tanggal']),
                $booking->id
            );
            $booking->save();

            foreach ($waktus as $w) {
                DetailBooking::create([
                    'booking_id' => $booking->id,
                    'jadwal_waktu_id' => $w->id,
                    'harga' => $hargaPerJam,
                    'status' => 'aktif',
                ]);

                $jd = $lockedDetails->get($w->id);
                $jd->status = 'dibooking';
                $jd->booking_id = $booking->id;
                $jd->save();
            }

            foreach ($produkSnapshots as $snap) {
                BookingProduk::create(['booking_id' => $booking->id, ...$snap]);
            }

            $pembayaran = Pembayaran::create([
                'booking_id' => $booking->id,
                'tipe' => 'Pelunasan',
                'bukti_pembayaran' => null,
                'amount' => $grandTotal,
                'method' => $method,
                'status_verifikasi' => 'valid',
                'verified_by' => $admin->id,
                'verified_at' => now(),
            ]);

            $booking->setRelation('lapangan', $lapangan);
            $this->keuanganService->recordBookingPayment($pembayaran, $booking, $admin->id);

            return $booking;
        });

        return $this->successResponse($this->formatBookingDetail($booking->fresh([
            'user:id,nama,username,email,no_hp',
            'lapangan:id,nama_lapangan,tipe,harga_per_jam',
            'details.jadwalWaktu',
            'details.pembatalan',
            'bookingProduks',
            'pembayarans',
        ])), 'Booking walk-in berhasil dibuat dan tercatat di keuangan.', 201);
    }

    public function reschedule(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'tanggal_baru' => ['required', 'date_format:Y-m-d'],
            'jadwal_waktu_ids' => ['required', 'array', 'min:1'],
            'jadwal_waktu_ids.*' => ['required', 'integer', 'distinct', 'exists:jadwal_waktus,id'],
        ]);

        $admin = $request->user();

        $booking = DB::transaction(function () use ($id, $validated, $admin) {
            $booking = Booking::with(['details.jadwalWaktu', 'bookingProduks', 'lapangan'])
                ->where('id', $id)
                ->lockForUpdate()
                ->firstOrFail();

            $newHarian = JadwalHarian::where('lapangan_id', $booking->lapangan_id)
                ->whereDate('tanggal', $validated['tanggal_baru'])
                ->first();

            if (! $newHarian || $newHarian->status_hari !== 'tersedia') {
                throw new UnprocessableEntityHttpException('Jadwal harian tanggal baru tidak tersedia.');
            }

            $newWaktus = JadwalWaktu::where('lapangan_id', $booking->lapangan_id)
                ->whereIn('id', $validated['jadwal_waktu_ids'])
                ->orderBy('jam_mulai')
                ->get();

            if ($newWaktus->count() !== count($validated['jadwal_waktu_ids'])) {
                throw new UnprocessableEntityHttpException('Slot waktu tidak sesuai dengan lapangan booking ini.');
            }

            $oldDetailSlots = JadwalDetail::where('booking_id', $booking->id)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $newDetailRows = JadwalDetail::where('jadwal_harian_id', $newHarian->id)
                ->whereIn('jadwal_waktu_id', $newWaktus->pluck('id'))
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('jadwal_waktu_id');

            if ($newDetailRows->count() !== $newWaktus->count()) {
                throw new UnprocessableEntityHttpException('Salah satu slot baru belum disinkronisasi.');
            }

            foreach ($newWaktus as $w) {
                $jd = $newDetailRows->get($w->id);
                if ($jd->status === 'dibooking' && $jd->booking_id !== $booking->id) {
                    throw new ConflictHttpException('Slot jam '.substr($w->jam_mulai, 0, 5).' sudah dibooking pengguna lain.');
                }
                if ($jd->status === 'hold' && $jd->booking_id !== $booking->id) {
                    $holder = Booking::find($jd->booking_id);
                    if ($holder && $holder->status === 'hold' && $holder->expired_at && $holder->expired_at->isFuture()) {
                        throw new ConflictHttpException('Slot jam '.substr($w->jam_mulai, 0, 5).' sedang dikunci pengguna lain.');
                    }
                }
            }

            $tanggalLama = $booking->tanggal->toDateString();
            $oldJamLabel = $booking->details->where('status', 'aktif')
                ->map(fn (DetailBooking $d) => substr($d->jadwalWaktu->jam_mulai, 0, 5).'-'.substr($d->jadwalWaktu->jam_selesai, 0, 5))
                ->implode(', ');
            $newJamLabel = $newWaktus->map(fn (JadwalWaktu $w) => substr($w->jam_mulai, 0, 5).'-'.substr($w->jam_selesai, 0, 5))
                ->implode(', ');

            // Lepas slot lama
            foreach ($oldDetailSlots as $old) {
                $old->status = 'tersedia';
                $old->booking_id = null;
                $old->save();
            }

            // Hapus detail lama & buat detail baru
            $firstOldDetail = $booking->details->first();
            DetailBooking::where('booking_id', $booking->id)->delete();

            $hargaPerJam = (float) ($booking->lapangan?->harga_per_jam ?? 0);
            $newFirstDetail = null;
            foreach ($newWaktus as $w) {
                $created = DetailBooking::create([
                    'booking_id' => $booking->id,
                    'jadwal_waktu_id' => $w->id,
                    'harga' => $hargaPerJam,
                    'status' => 'aktif',
                ]);
                $newFirstDetail ??= $created;

                $jd = $newDetailRows->get($w->id);
                $jd->status = 'dibooking';
                $jd->booking_id = $booking->id;
                $jd->save();
            }

            $produkTotal = (float) $booking->bookingProduks->sum('subtotal');
            $newTotal = round($hargaPerJam * $newWaktus->count() + $produkTotal, 2);
            $paid = (float) $booking->pembayarans()->where('status_verifikasi', 'valid')->sum('amount');

            $booking->tanggal = $validated['tanggal_baru'];
            $booking->total_amount = $newTotal;
            $booking->remaining_amount = max(0, round($newTotal - $paid, 2));
            $booking->save();

            HistoryUbahJadwal::create([
                'detail_booking_id' => $newFirstDetail?->id ?? $firstOldDetail?->id,
                'member_id' => null,
                'tipe' => 'reguler',
                'tanggal_lama' => $tanggalLama,
                'jam_lama' => $oldJamLabel ?: '-',
                'tanggal_baru' => $validated['tanggal_baru'],
                'jam_baru' => $newJamLabel,
                'lapangan_id' => $booking->lapangan_id,
                'user_id' => $admin->id,
                'waktu_ubah' => now(),
            ]);

            return $booking;
        });

        return $this->successResponse($this->formatBookingDetail($booking->fresh([
            'user:id,nama,username,email,no_hp',
            'lapangan:id,nama_lapangan,tipe,harga_per_jam',
            'details.jadwalWaktu',
            'details.pembatalan',
            'bookingProduks',
            'pembayarans',
        ])), 'Jadwal booking berhasil diubah oleh admin.');
    }

    public function invoice(int $id): JsonResponse
    {
        $booking = Booking::with([
            'user:id,nama,username,email,no_hp',
            'lapangan:id,nama_lapangan,tipe,harga_per_jam',
            'details.jadwalWaktu',
            'bookingProduks',
            'pembayarans' => fn ($q) => $q->where('status_verifikasi', 'valid'),
        ])->findOrFail($id);

        $sewaItems = $booking->details->where('status', 'aktif')->map(fn (DetailBooking $d) => [
            'deskripsi' => "{$booking->lapangan?->nama_lapangan} ({$booking->tanggal?->format('d/m/Y')}) ".substr($d->jadwalWaktu->jam_mulai, 0, 5).' - '.substr($d->jadwalWaktu->jam_selesai, 0, 5),
            'qty' => 1,
            'harga_satuan' => (float) $d->harga,
            'subtotal' => (float) $d->harga,
        ])->values()->all();

        $produkItems = $booking->bookingProduks->map(fn (BookingProduk $bp) => [
            'deskripsi' => $bp->nama_produk_snapshot,
            'qty' => $bp->qty,
            'harga_satuan' => (float) $bp->harga_satuan,
            'subtotal' => (float) $bp->subtotal,
        ])->values()->all();

        return $this->successResponse([
            'nomor_invoice' => 'INV-'.$booking->kode_booking,
            'tanggal_cetak' => now()->toIso8601String(),
            'brand' => 'SportField',
            'customer' => [
                'nama' => $booking->user?->nama ?? 'Walk-In',
                'username' => $booking->user?->username,
                'email' => $booking->user?->email,
                'no_hp' => $booking->user?->no_hp,
            ],
            'booking' => [
                'kode_booking' => $booking->kode_booking,
                'tipe_booking' => $booking->tipe_booking,
                'tanggal_main' => $booking->tanggal?->toDateString(),
                'status' => $booking->status,
                'payment_status' => $booking->payment_status,
            ],
            'items' => array_merge($sewaItems, $produkItems),
            'total_sewa' => round((float) $booking->details->where('status', 'aktif')->sum('harga'), 2),
            'total_produk' => round((float) $booking->bookingProduks->sum('subtotal'), 2),
            'grand_total' => (float) $booking->total_amount,
            'total_dibayar' => round((float) $booking->pembayarans->sum('amount'), 2),
            'sisa_tagihan' => (float) $booking->remaining_amount,
        ], 'Berhasil memuat data invoice.');
    }

    private function formatBookingDetail(Booking $booking): array
    {
        return [
            'id' => $booking->id,
            'kode_booking' => $booking->kode_booking,
            'tipe_booking' => $booking->tipe_booking,
            'tanggal' => $booking->tanggal?->toDateString(),
            'status' => $booking->status,
            'payment_status' => $booking->payment_status,
            'payment_method' => $booking->payment_method,
            'dp_amount' => (float) $booking->dp_amount,
            'total_amount' => (float) $booking->total_amount,
            'remaining_amount' => (float) $booking->remaining_amount,
            'alasan_penolakan' => $booking->alasan_penolakan,
            'user' => $booking->user ? [
                'id' => $booking->user->id,
                'nama' => $booking->user->nama,
                'username' => $booking->user->username,
                'email' => $booking->user->email,
                'no_hp' => $booking->user->no_hp,
            ] : null,
            'lapangan' => $booking->lapangan ? [
                'id' => $booking->lapangan->id,
                'nama_lapangan' => $booking->lapangan->nama_lapangan,
                'tipe' => $booking->lapangan->tipe,
                'harga_per_jam' => (float) $booking->lapangan->harga_per_jam,
            ] : null,
            'slots' => $booking->details->map(fn (DetailBooking $d) => [
                'id' => $d->id,
                'jadwal_waktu_id' => $d->jadwal_waktu_id,
                'jam_display' => substr($d->jadwalWaktu->jam_mulai, 0, 5).' - '.substr($d->jadwalWaktu->jam_selesai, 0, 5),
                'harga' => (float) $d->harga,
                'status' => $d->status,
                'refund_status' => $d->pembatalan?->status,
            ])->values()->all(),
            'produk' => $booking->bookingProduks->map(fn (BookingProduk $bp) => [
                'id' => $bp->id,
                'produk_id' => $bp->produk_id,
                'nama_produk' => $bp->nama_produk_snapshot,
                'harga_satuan' => (float) $bp->harga_satuan,
                'qty' => $bp->qty,
                'subtotal' => (float) $bp->subtotal,
            ])->values()->all(),
            'pembayaran' => $booking->pembayarans->map(fn (Pembayaran $p) => [
                'id' => $p->id,
                'tipe' => $p->tipe,
                'amount' => (float) $p->amount,
                'method' => $p->method,
                'status_verifikasi' => $p->status_verifikasi,
                'bukti_url' => $p->bukti_pembayaran ? url('/api/v1/files/bukti-pembayaran/'.$p->bukti_pembayaran) : null,
                'verified_at' => $p->verified_at?->toIso8601String(),
            ])->values()->all(),
        ];
    }
}
