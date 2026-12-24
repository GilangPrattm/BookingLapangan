<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\PembatalanBooking;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AdminPembatalanController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = PembatalanBooking::with(['user:id,nama,username,email', 'processor:id,nama'])
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->latest('id');

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $perPage = min(100, max(5, (int) ($request->integer('per_page') ?: 15)));
        $paginator = $query->paginate($perPage);

        $data = collect($paginator->items())->map(fn (PembatalanBooking $r) => [
            'id' => $r->id,
            'detail_booking_id' => $r->detail_booking_id,
            'nama_lapangan' => $r->nama_lapangan,
            'tanggal_main' => $r->tanggal_main?->toDateString(),
            'jam_main' => $r->jam_main,
            'nama_pengaju' => $r->nama_pengaju,
            'bank_ewallet' => $r->bank_ewallet,
            'nomor_rekening' => $r->nomor_rekening,
            'atas_nama' => $r->atas_nama,
            'jumlah_refund' => (float) $r->jumlah_refund,
            'status' => $r->status,
            'keterangan' => $r->keterangan,
            'bukti_refund_url' => $r->bukti_refund ? url('/api/v1/files/bukti-refund/'.$r->bukti_refund) : null,
            'requested_at' => $r->requested_at?->toIso8601String(),
            'processed_at' => $r->processed_at?->toIso8601String(),
            'processed_by' => $r->processor?->nama,
        ])->all();

        return $this->paginatedResponse($paginator, $data, 'Berhasil memuat daftar pengajuan pembatalan & refund.');
    }

    public function approve(Request $request, int $id): JsonResponse
    {
        $pembatalan = PembatalanBooking::findOrFail($id);

        if ($pembatalan->status !== 'pending') {
            return $this->errorResponse('Pengajuan ini sudah pernah diproses sebelumnya.', 422);
        }

        $validated = $request->validate([
            'bukti_refund' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'mimetypes:image/jpeg,image/png,image/webp,application/pdf', 'max:4096'],
            'keterangan' => ['nullable', 'string', 'max:500'],
        ], [
            'bukti_refund.required' => 'Bukti transfer refund wajib diunggah.',
        ]);

        $file = $request->file('bukti_refund');
        $ext = strtolower($file->getClientOriginalExtension() ?: $file->extension() ?: 'bin');
        $filename = 'refund_'.$pembatalan->id.'_'.Str::uuid()->toString().'.'.$ext;
        Storage::disk('local')->putFileAs('bukti_refund', $file, $filename);

        $pembatalan->status = 'approved';
        $pembatalan->bukti_refund = $filename;
        $pembatalan->keterangan = $validated['keterangan'] ?? 'Refund telah ditransfer.';
        $pembatalan->processed_at = now();
        $pembatalan->processed_by = $request->user()->id;
        $pembatalan->save();

        return $this->successResponse([
            'id' => $pembatalan->id,
            'status' => $pembatalan->status,
            'bukti_refund_url' => url('/api/v1/files/bukti-refund/'.$filename),
            'processed_by' => $request->user()->id,
            'processed_at' => $pembatalan->processed_at?->toIso8601String(),
        ], 'Pengajuan refund berhasil disetujui.');
    }

    public function reject(Request $request, int $id): JsonResponse
    {
        $pembatalan = PembatalanBooking::findOrFail($id);

        if ($pembatalan->status !== 'pending') {
            return $this->errorResponse('Pengajuan ini sudah pernah diproses sebelumnya.', 422);
        }

        $validated = $request->validate([
            'keterangan' => ['required', 'string', 'min:3', 'max:500'],
        ], [
            'keterangan.required' => 'Alasan penolakan refund wajib diisi.',
        ]);

        $pembatalan->status = 'rejected';
        $pembatalan->keterangan = $validated['keterangan'];
        $pembatalan->processed_at = now();
        $pembatalan->processed_by = $request->user()->id;
        $pembatalan->save();

        return $this->successResponse([
            'id' => $pembatalan->id,
            'status' => $pembatalan->status,
            'keterangan' => $pembatalan->keterangan,
            'processed_by' => $request->user()->id,
            'processed_at' => $pembatalan->processed_at?->toIso8601String(),
        ], 'Pengajuan refund telah ditolak.');
    }

    public function destroy(int $id): JsonResponse
    {
        $pembatalan = PembatalanBooking::findOrFail($id);
        if ($pembatalan->bukti_refund && Storage::disk('local')->exists('bukti_refund/'.$pembatalan->bukti_refund)) {
            Storage::disk('local')->delete('bukti_refund/'.$pembatalan->bukti_refund);
        }
        $pembatalan->delete();

        return $this->successResponse(null, 'Data pengajuan pembatalan berhasil dihapus.');
    }
}
