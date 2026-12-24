<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Keuangan;
use App\Models\Pengeluaran;
use App\Services\KeuanganService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AdminKeuanganController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly KeuanganService $keuanganService,
    ) {}

    public function keuanganIndex(Request $request): JsonResponse
    {
        $query = Keuangan::with('editor:id,nama')->orderByDesc('tanggal')->orderByDesc('id');

        if ($request->filled('jenis')) {
            $query->where('jenis', $request->input('jenis'));
        }
        if ($request->filled('tanggal_mulai')) {
            $query->whereDate('tanggal', '>=', $request->input('tanggal_mulai'));
        }
        if ($request->filled('tanggal_akhir')) {
            $query->whereDate('tanggal', '<=', $request->input('tanggal_akhir'));
        }

        $totalPemasukan = (float) (clone $query)->where('jenis', 'pemasukan')->sum('jumlah');
        $totalPengeluaran = (float) (clone $query)->where('jenis', 'pengeluaran')->sum('jumlah');

        $perPage = min(100, max(5, (int) ($request->integer('per_page') ?: 20)));
        $paginator = $query->paginate($perPage);

        $data = collect($paginator->items())->map(fn (Keuangan $k) => [
            'id' => $k->id,
            'tanggal' => $k->tanggal?->toDateString(),
            'jenis' => $k->jenis,
            'kategori' => $k->kategori,
            'keterangan' => $k->keterangan,
            'jumlah' => (float) $k->jumlah,
            'sumber' => $k->sumber,
            'booking_id' => $k->booking_id,
            'pembayaran_id' => $k->pembayaran_id,
            'pengeluaran_id' => $k->pengeluaran_id,
            'updated_by' => $k->editor?->nama,
        ])->all();

        return $this->paginatedResponse($paginator, $data, 'Berhasil memuat laporan keuangan.', [
            'summary' => [
                'total_pemasukan' => round($totalPemasukan, 2),
                'total_pengeluaran' => round($totalPengeluaran, 2),
                'saldo_bersih' => round($totalPemasukan - $totalPengeluaran, 2),
            ],
        ]);
    }

    public function keuanganUpdate(Request $request, int $id): JsonResponse
    {
        $keuangan = Keuangan::findOrFail($id);

        $validated = $request->validate([
            'tanggal' => ['sometimes', 'date_format:Y-m-d'],
            'kategori' => ['sometimes', 'string', 'max:100'],
            'keterangan' => ['sometimes', 'nullable', 'string', 'max:500'],
            'jumlah' => ['sometimes', 'numeric', 'min:0'],
            'sumber' => ['sometimes', Rule::in(['DP', 'Pelunasan', 'Pengeluaran', 'Lainnya'])],
        ]);

        $keuangan->fill($validated);
        $keuangan->updated_by = $request->user()->id;
        $keuangan->save();

        return $this->successResponse([
            'id' => $keuangan->id,
            'tanggal' => $keuangan->tanggal?->toDateString(),
            'jenis' => $keuangan->jenis,
            'kategori' => $keuangan->kategori,
            'keterangan' => $keuangan->keterangan,
            'jumlah' => (float) $keuangan->jumlah,
            'updated_by' => $keuangan->updated_by,
        ], 'Transaksi keuangan berhasil diperbarui.');
    }

    public function pengeluaranIndex(Request $request): JsonResponse
    {
        $query = Pengeluaran::with(['creator:id,nama', 'editor:id,nama'])
            ->orderByDesc('tanggal')
            ->orderByDesc('id');

        if ($request->filled('tanggal_mulai')) {
            $query->whereDate('tanggal', '>=', $request->input('tanggal_mulai'));
        }
        if ($request->filled('tanggal_akhir')) {
            $query->whereDate('tanggal', '<=', $request->input('tanggal_akhir'));
        }

        $total = (float) (clone $query)->sum('jumlah');
        $perPage = min(100, max(5, (int) ($request->integer('per_page') ?: 20)));
        $paginator = $query->paginate($perPage);

        $data = collect($paginator->items())->map(fn (Pengeluaran $p) => [
            'id' => $p->id,
            'tanggal' => $p->tanggal?->toDateString(),
            'kategori' => $p->kategori,
            'keterangan' => $p->keterangan,
            'jumlah' => (float) $p->jumlah,
            'input_by' => $p->creator?->nama,
            'updated_by' => $p->editor?->nama,
        ])->all();

        return $this->paginatedResponse($paginator, $data, 'Berhasil memuat daftar pengeluaran.', [
            'summary' => ['total_pengeluaran' => round($total, 2)],
        ]);
    }

    public function pengeluaranStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tanggal' => ['required', 'date_format:Y-m-d'],
            'kategori' => ['required', 'string', 'max:100'],
            'keterangan' => ['nullable', 'string', 'max:500'],
            'jumlah' => ['required', 'numeric', 'min:0.01'],
        ]);

        $adminId = $request->user()->id;

        $pengeluaran = DB::transaction(function () use ($validated, $adminId) {
            $p = Pengeluaran::create([
                ...$validated,
                'input_by' => $adminId,
                'updated_by' => $adminId,
            ]);

            $this->keuanganService->syncPengeluaran($p, $adminId);

            return $p;
        });

        return $this->successResponse([
            'id' => $pengeluaran->id,
            'tanggal' => $pengeluaran->tanggal?->toDateString(),
            'kategori' => $pengeluaran->kategori,
            'keterangan' => $pengeluaran->keterangan,
            'jumlah' => (float) $pengeluaran->jumlah,
        ], 'Pengeluaran berhasil dicatat dan tersinkron ke laporan keuangan.', 201);
    }

    public function pengeluaranUpdate(Request $request, int $id): JsonResponse
    {
        $pengeluaran = Pengeluaran::findOrFail($id);

        $validated = $request->validate([
            'tanggal' => ['sometimes', 'date_format:Y-m-d'],
            'kategori' => ['sometimes', 'string', 'max:100'],
            'keterangan' => ['sometimes', 'nullable', 'string', 'max:500'],
            'jumlah' => ['sometimes', 'numeric', 'min:0.01'],
        ]);

        $adminId = $request->user()->id;

        DB::transaction(function () use ($pengeluaran, $validated, $adminId) {
            $pengeluaran->fill($validated);
            $pengeluaran->updated_by = $adminId;
            $pengeluaran->save();

            $this->keuanganService->syncPengeluaran($pengeluaran, $adminId);
        });

        return $this->successResponse([
            'id' => $pengeluaran->id,
            'tanggal' => $pengeluaran->tanggal?->toDateString(),
            'kategori' => $pengeluaran->kategori,
            'keterangan' => $pengeluaran->keterangan,
            'jumlah' => (float) $pengeluaran->jumlah,
        ], 'Pengeluaran dan laporan keuangan berhasil diperbarui.');
    }

    public function pengeluaranDestroy(int $id): JsonResponse
    {
        $pengeluaran = Pengeluaran::findOrFail($id);

        DB::transaction(function () use ($pengeluaran) {
            Keuangan::where('pengeluaran_id', $pengeluaran->id)->delete();
            $pengeluaran->delete();
        });

        return $this->successResponse(null, 'Pengeluaran dan entri keuangan terkait berhasil dihapus.');
    }
}
