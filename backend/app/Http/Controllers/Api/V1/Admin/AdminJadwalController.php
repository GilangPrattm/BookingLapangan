<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\JadwalDetail;
use App\Models\JadwalHarian;
use App\Models\JadwalWaktu;
use App\Models\JamOperasional;
use App\Models\LogSinkronisasi;
use App\Services\ScheduleSyncService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AdminJadwalController extends Controller
{
    use ApiResponse;

    private const HARI_ORDER = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

    public function __construct(
        private readonly ScheduleSyncService $syncService,
    ) {}

    public function jamOperasionalIndex(): JsonResponse
    {
        $rows = JamOperasional::all()
            ->sortBy(fn (JamOperasional $j) => array_search($j->hari, self::HARI_ORDER, true))
            ->values()
            ->map(fn (JamOperasional $j) => [
                'id' => $j->id,
                'hari' => $j->hari,
                'jam_buka' => substr($j->jam_buka, 0, 5),
                'jam_tutup' => substr($j->jam_tutup, 0, 5),
            ]);

        return $this->successResponse($rows, 'Berhasil memuat jam operasional.');
    }

    public function jamOperasionalUpdate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.hari' => ['required', Rule::in(self::HARI_ORDER)],
            'items.*.jam_buka' => ['required', 'date_format:H:i'],
            'items.*.jam_tutup' => ['required', 'date_format:H:i'],
        ]);

        foreach ($validated['items'] as $item) {
            if ($item['jam_buka'] >= $item['jam_tutup']) {
                return $this->errorResponse("Jam tutup hari {$item['hari']} harus lebih besar dari jam buka.", 422);
            }
        }

        DB::transaction(function () use ($validated) {
            foreach ($validated['items'] as $item) {
                JamOperasional::updateOrCreate(
                    ['hari' => $item['hari']],
                    [
                        'jam_buka' => $item['jam_buka'].':00',
                        'jam_tutup' => $item['jam_tutup'].':00',
                    ]
                );
            }
        });

        return $this->jamOperasionalIndex();
    }

    public function jadwalWaktuIndex(Request $request): JsonResponse
    {
        $query = JadwalWaktu::with('lapangan:id,nama_lapangan')->orderBy('lapangan_id')->orderBy('jam_mulai');
        if ($request->filled('lapangan_id')) {
            $query->where('lapangan_id', (int) $request->input('lapangan_id'));
        }

        $items = $query->get()->map(fn (JadwalWaktu $w) => [
            'id' => $w->id,
            'lapangan_id' => $w->lapangan_id,
            'nama_lapangan' => $w->lapangan?->nama_lapangan,
            'jam_mulai' => substr($w->jam_mulai, 0, 5),
            'jam_selesai' => substr($w->jam_selesai, 0, 5),
        ]);

        return $this->successResponse($items, 'Berhasil memuat master jadwal waktu.');
    }

    public function jadwalHarianIndex(Request $request): JsonResponse
    {
        $query = JadwalHarian::with('lapangan:id,nama_lapangan')
            ->orderByDesc('tanggal')
            ->orderBy('lapangan_id');

        if ($request->filled('lapangan_id')) {
            $query->where('lapangan_id', (int) $request->input('lapangan_id'));
        }
        if ($request->filled('tanggal')) {
            $query->whereDate('tanggal', $request->input('tanggal'));
        }

        $perPage = min(100, max(5, (int) ($request->integer('per_page') ?: 20)));
        $paginator = $query->paginate($perPage);

        $data = collect($paginator->items())->map(fn (JadwalHarian $h) => [
            'id' => $h->id,
            'lapangan_id' => $h->lapangan_id,
            'nama_lapangan' => $h->lapangan?->nama_lapangan,
            'tanggal' => $h->tanggal?->toDateString(),
            'hari' => $h->hari,
            'status_hari' => $h->status_hari,
        ])->all();

        return $this->paginatedResponse($paginator, $data, 'Berhasil memuat jadwal harian.');
    }

    public function slots(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'lapangan_id' => ['required', 'integer', 'exists:lapangans,id'],
            'tanggal' => ['required', 'date_format:Y-m-d'],
        ]);

        $harian = JadwalHarian::where('lapangan_id', $validated['lapangan_id'])
            ->whereDate('tanggal', $validated['tanggal'])
            ->first();

        if (! $harian) {
            return $this->successResponse([
                'jadwal_harian' => null,
                'slots' => [],
            ], 'Jadwal harian untuk tanggal tersebut belum tersedia.');
        }

        $slots = JadwalDetail::with(['jadwalWaktu', 'booking:id,kode_booking,user_id,status', 'memberJadwal.member:id,kode_member,user_id'])
            ->where('jadwal_harian_id', $harian->id)
            ->get()
            ->sortBy(fn (JadwalDetail $d) => $d->jadwalWaktu?->jam_mulai ?? '99:99:99')
            ->values()
            ->map(fn (JadwalDetail $d) => [
                'id' => $d->id,
                'jadwal_waktu_id' => $d->jadwal_waktu_id,
                'jam_mulai' => substr($d->jadwalWaktu->jam_mulai, 0, 5),
                'jam_selesai' => substr($d->jadwalWaktu->jam_selesai, 0, 5),
                'jam_display' => substr($d->jadwalWaktu->jam_mulai, 0, 5).' - '.substr($d->jadwalWaktu->jam_selesai, 0, 5),
                'status' => $d->status,
                'booking_id' => $d->booking_id,
                'kode_booking' => $d->booking?->kode_booking,
                'member_jadwal_id' => $d->member_jadwal_id,
                'kode_member' => $d->memberJadwal?->member?->kode_member,
            ]);

        return $this->successResponse([
            'jadwal_harian' => [
                'id' => $harian->id,
                'lapangan_id' => $harian->lapangan_id,
                'tanggal' => $harian->tanggal?->toDateString(),
                'hari' => $harian->hari,
                'status_hari' => $harian->status_hari,
            ],
            'slots' => $slots,
        ], 'Berhasil memuat matrix slot jadwal.');
    }

    public function updateSlotStatus(Request $request, int $detailId): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(['tersedia', 'dibooking'])],
        ]);

        $detail = DB::transaction(function () use ($detailId, $validated) {
            $jd = JadwalDetail::where('id', $detailId)->lockForUpdate()->firstOrFail();
            $jd->status = $validated['status'];
            if ($validated['status'] === 'tersedia') {
                $jd->booking_id = null;
                $jd->member_jadwal_id = null;
            }
            $jd->save();

            return $jd;
        });

        return $this->successResponse([
            'id' => $detail->id,
            'status' => $detail->status,
        ], 'Status slot berhasil diperbarui.');
    }

    public function sync(Request $request): JsonResponse
    {
        $days = min(365, max(1, (int) ($request->integer('days') ?: 150)));
        $log = $this->syncService->sync($days);

        return $this->successResponse([
            'id' => $log->id,
            'waktu_sinkron' => $log->waktu_sinkron?->toIso8601String(),
            'jumlah_lapangan' => $log->jumlah_lapangan,
            'jumlah_jadwal_harian' => $log->jumlah_jadwal_harian,
            'jumlah_jadwal_waktu' => $log->jumlah_jadwal_waktu,
            'pesan' => $log->pesan,
        ], 'Sinkronisasi jadwal berhasil dijalankan.');
    }

    public function syncLogs(): JsonResponse
    {
        $logs = LogSinkronisasi::latest('id')->limit(30)->get()->map(fn (LogSinkronisasi $l) => [
            'id' => $l->id,
            'waktu_sinkron' => $l->waktu_sinkron?->toIso8601String(),
            'jumlah_lapangan' => $l->jumlah_lapangan,
            'jumlah_jadwal_harian' => $l->jumlah_jadwal_harian,
            'jumlah_jadwal_waktu' => $l->jumlah_jadwal_waktu,
            'pesan' => $l->pesan,
        ]);

        return $this->successResponse($logs, 'Berhasil memuat riwayat sinkronisasi.');
    }
}
