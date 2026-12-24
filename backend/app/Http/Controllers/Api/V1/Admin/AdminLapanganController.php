<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\LapanganResource;
use App\Models\Booking;
use App\Models\Lapangan;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminLapanganController extends Controller
{
    use ApiResponse;

    public function index(): JsonResponse
    {
        $items = Lapangan::orderBy('id')->get();

        return $this->successResponse(LapanganResource::collection($items), 'Berhasil memuat daftar lapangan.');
    }

    public function show(int $id): JsonResponse
    {
        $lapangan = Lapangan::findOrFail($id);

        return $this->successResponse(new LapanganResource($lapangan), 'Berhasil memuat detail lapangan.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nama_lapangan' => ['required', 'string', 'max:100'],
            'tipe' => ['required', 'string', 'max:50'],
            'harga_per_jam' => ['required', 'numeric', 'min:0'],
            'harga_per_jam_member' => ['required', 'numeric', 'min:0'],
            'deskripsi' => ['nullable', 'string', 'max:2000'],
            'status' => ['sometimes', Rule::in(['aktif', 'nonaktif'])],
            'foto' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'mimetypes:image/jpeg,image/png,image/webp', 'max:2048'],
        ]);

        if ($request->hasFile('foto')) {
            $file = $request->file('foto');
            $filename = 'lapangan_'.Str::uuid()->toString().'.'.strtolower($file->extension() ?: 'jpg');
            Storage::disk('public')->putFileAs('lapangan', $file, $filename);
            $validated['foto'] = $filename;
        }

        $validated['status'] = $validated['status'] ?? 'aktif';
        $lapangan = Lapangan::create($validated);

        return $this->successResponse(new LapanganResource($lapangan), 'Lapangan berhasil ditambahkan.', 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $lapangan = Lapangan::findOrFail($id);

        $validated = $request->validate([
            'nama_lapangan' => ['sometimes', 'required', 'string', 'max:100'],
            'tipe' => ['sometimes', 'required', 'string', 'max:50'],
            'harga_per_jam' => ['sometimes', 'required', 'numeric', 'min:0'],
            'harga_per_jam_member' => ['sometimes', 'required', 'numeric', 'min:0'],
            'deskripsi' => ['nullable', 'string', 'max:2000'],
            'status' => ['sometimes', Rule::in(['aktif', 'nonaktif'])],
            'foto' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'mimetypes:image/jpeg,image/png,image/webp', 'max:2048'],
        ]);

        if ($request->hasFile('foto')) {
            $oldFoto = $lapangan->foto;
            $file = $request->file('foto');
            $filename = 'lapangan_'.Str::uuid()->toString().'.'.strtolower($file->extension() ?: 'jpg');
            Storage::disk('public')->putFileAs('lapangan', $file, $filename);
            $validated['foto'] = $filename;

            if ($oldFoto && Storage::disk('public')->exists('lapangan/'.$oldFoto)) {
                Storage::disk('public')->delete('lapangan/'.$oldFoto);
            }
        }

        $lapangan->update($validated);

        return $this->successResponse(new LapanganResource($lapangan->fresh()), 'Lapangan berhasil diperbarui.');
    }

    public function destroy(int $id): JsonResponse
    {
        $lapangan = Lapangan::findOrFail($id);

        $hasActiveBooking = Booking::where('lapangan_id', $lapangan->id)
            ->whereIn('status', ['hold', 'menunggu', 'belum_lunas', 'disetujui'])
            ->exists();

        if ($hasActiveBooking) {
            return $this->errorResponse(
                'Lapangan tidak dapat dihapus karena masih memiliki booking aktif. Ubah status menjadi nonaktif saja.',
                422
            );
        }

        if ($lapangan->foto && Storage::disk('public')->exists('lapangan/'.$lapangan->foto)) {
            Storage::disk('public')->delete('lapangan/'.$lapangan->foto);
        }

        $lapangan->delete();

        return $this->successResponse(null, 'Lapangan berhasil dihapus.');
    }
}
