<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProdukResource;
use App\Models\Produk;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminProdukController extends Controller
{
    use ApiResponse;

    public function index(): JsonResponse
    {
        $items = Produk::orderBy('id')->get();

        return $this->successResponse(ProdukResource::collection($items), 'Berhasil memuat daftar produk.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nama_produk' => ['required', 'string', 'max:120'],
            'harga' => ['required', 'numeric', 'min:0'],
            'kategori' => ['nullable', 'string', 'max:60'],
            'deskripsi' => ['nullable', 'string', 'max:1000'],
            'status' => ['sometimes', Rule::in(['aktif', 'nonaktif'])],
            'foto' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'mimetypes:image/jpeg,image/png,image/webp', 'max:2048'],
        ]);

        if ($request->hasFile('foto')) {
            $file = $request->file('foto');
            $filename = 'produk_'.Str::uuid()->toString().'.'.strtolower($file->extension() ?: 'jpg');
            Storage::disk('public')->putFileAs('produk', $file, $filename);
            $validated['foto'] = $filename;
        }

        $validated['status'] = $validated['status'] ?? 'aktif';
        $produk = Produk::create($validated);

        return $this->successResponse(new ProdukResource($produk), 'Produk berhasil ditambahkan.', 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $produk = Produk::findOrFail($id);

        $validated = $request->validate([
            'nama_produk' => ['sometimes', 'required', 'string', 'max:120'],
            'harga' => ['sometimes', 'required', 'numeric', 'min:0'],
            'kategori' => ['nullable', 'string', 'max:60'],
            'deskripsi' => ['nullable', 'string', 'max:1000'],
            'status' => ['sometimes', Rule::in(['aktif', 'nonaktif'])],
            'foto' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'mimetypes:image/jpeg,image/png,image/webp', 'max:2048'],
        ]);

        if ($request->hasFile('foto')) {
            $oldFoto = $produk->foto;
            $file = $request->file('foto');
            $filename = 'produk_'.Str::uuid()->toString().'.'.strtolower($file->extension() ?: 'jpg');
            Storage::disk('public')->putFileAs('produk', $file, $filename);
            $validated['foto'] = $filename;

            if ($oldFoto && Storage::disk('public')->exists('produk/'.$oldFoto)) {
                Storage::disk('public')->delete('produk/'.$oldFoto);
            }
        }

        $produk->update($validated);

        return $this->successResponse(new ProdukResource($produk->fresh()), 'Produk berhasil diperbarui.');
    }

    public function destroy(int $id): JsonResponse
    {
        $produk = Produk::findOrFail($id);

        if ($produk->foto && Storage::disk('public')->exists('produk/'.$produk->foto)) {
            Storage::disk('public')->delete('produk/'.$produk->foto);
        }

        $produk->delete();

        return $this->successResponse(null, 'Produk berhasil dihapus.');
    }
}
