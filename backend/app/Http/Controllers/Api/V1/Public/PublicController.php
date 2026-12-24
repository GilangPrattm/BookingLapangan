<?php

namespace App\Http\Controllers\Api\V1\Public;

use App\Http\Controllers\Controller;
use App\Http\Resources\FaqResource;
use App\Http\Resources\FasilitasResource;
use App\Http\Resources\LapanganResource;
use App\Http\Resources\ProdukResource;
use App\Http\Resources\TestimoniResource;
use App\Http\Resources\WebConfigResource;
use App\Models\Faq;
use App\Models\Fasilitas;
use App\Models\Lapangan;
use App\Models\Produk;
use App\Models\Saran;
use App\Models\WebConfig;
use App\Services\SlotAvailabilityService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PublicController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly SlotAvailabilityService $slotAvailabilityService,
    ) {}

    public function home(): JsonResponse
    {
        $config = WebConfig::first() ?? new WebConfig([
            'total_lapangan' => 4,
            'jam_operasional' => '07-23',
            'min_dp_persen' => 50,
        ]);

        $lapangans = Lapangan::where('status', 'aktif')->orderBy('id')->get();
        $fasilitas = Fasilitas::orderBy('id')->get();
        $testimoni = Saran::latest()->limit(3)->get();
        $faqs = Faq::orderBy('id')->get();

        return $this->successResponse([
            'web_config' => new WebConfigResource($config),
            'lapangans' => LapanganResource::collection($lapangans),
            'fasilitas' => FasilitasResource::collection($fasilitas),
            'testimoni' => TestimoniResource::collection($testimoni),
            'faqs' => FaqResource::collection($faqs),
        ], 'Berhasil memuat data beranda.');
    }

    public function lapanganIndex(): JsonResponse
    {
        $lapangans = Lapangan::where('status', 'aktif')->orderBy('id')->get();

        return $this->successResponse(
            LapanganResource::collection($lapangans),
            'Berhasil memuat daftar lapangan.'
        );
    }

    public function lapanganShow(int $id): JsonResponse
    {
        $lapangan = Lapangan::where('status', 'aktif')->find($id);

        if (! $lapangan) {
            return $this->errorResponse('Lapangan tidak ditemukan.', 404);
        }

        return $this->successResponse(
            new LapanganResource($lapangan),
            'Berhasil memuat detail lapangan.'
        );
    }

    public function lapanganSlots(Request $request, int $id): JsonResponse
    {
        $lapangan = Lapangan::where('status', 'aktif')->find($id);

        if (! $lapangan) {
            return $this->errorResponse('Lapangan tidak ditemukan.', 404);
        }

        $validated = $request->validate([
            'tanggal' => ['nullable', 'date_format:Y-m-d'],
            'mode' => ['nullable', 'in:reguler,member'],
        ]);

        $tanggal = $validated['tanggal'] ?? now()->toDateString();
        $mode = $validated['mode'] ?? 'reguler';

        $data = $this->slotAvailabilityService->getSlotsForDate(
            $lapangan,
            $tanggal,
            $mode,
            $request->user('sanctum')
        );

        return $this->successResponse($data, 'Berhasil memuat jadwal slot lapangan.');
    }

    public function produkIndex(): JsonResponse
    {
        $produks = Produk::where('status', 'aktif')
            ->orderBy('kategori')
            ->orderBy('nama_produk')
            ->get();

        return $this->successResponse(
            ProdukResource::collection($produks),
            'Berhasil memuat daftar produk tambahan.'
        );
    }

    public function testimoniIndex(Request $request): JsonResponse
    {
        $limit = max(1, min(50, (int) $request->query('limit', 6)));
        $testimoni = Saran::latest()->limit($limit)->get();

        return $this->successResponse(
            TestimoniResource::collection($testimoni),
            'Berhasil memuat testimoni.'
        );
    }

    public function faqIndex(): JsonResponse
    {
        $faqs = Faq::orderBy('id')->get();

        return $this->successResponse(
            FaqResource::collection($faqs),
            'Berhasil memuat FAQ.'
        );
    }
}
