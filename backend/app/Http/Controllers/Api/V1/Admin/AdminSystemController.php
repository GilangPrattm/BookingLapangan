<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\FaqResource;
use App\Http\Resources\FasilitasResource;
use App\Http\Resources\WebConfigResource;
use App\Models\Faq;
use App\Models\Fasilitas;
use App\Models\Saran;
use App\Models\User;
use App\Models\WebConfig;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class AdminSystemController extends Controller
{
    use ApiResponse;

    // --- Saran ---
    public function saranIndex(Request $request): JsonResponse
    {
        $perPage = min(100, max(5, (int) ($request->integer('per_page') ?: 20)));
        $paginator = Saran::latest('id')->paginate($perPage);

        $data = collect($paginator->items())->map(fn (Saran $s) => [
            'id' => $s->id,
            'user_id' => $s->user_id,
            'nama' => $s->nama,
            'email' => $s->email,
            'kategori' => $s->kategori,
            'rating' => $s->rating,
            'pesan' => $s->pesan,
            'is_anonim' => (bool) $s->is_anonim,
            'created_at' => $s->created_at?->toIso8601String(),
        ])->all();

        return $this->paginatedResponse($paginator, $data, 'Berhasil memuat daftar saran.');
    }

    public function saranDestroy(int $id): JsonResponse
    {
        Saran::findOrFail($id)->delete();

        return $this->successResponse(null, 'Saran berhasil dihapus.');
    }

    // --- Users (Pelanggan / Member) ---
    public function usersIndex(Request $request): JsonResponse
    {
        $query = User::whereIn('role', ['user', 'member'])
            ->withCount('bookings')
            ->latest('id');

        if ($request->filled('q')) {
            $q = trim((string) $request->input('q'));
            $query->where(function ($sub) use ($q) {
                $sub->where('nama', 'like', "%{$q}%")
                    ->orWhere('username', 'like', "%{$q}%")
                    ->orWhere('email', 'like', "%{$q}%");
            });
        }

        $perPage = min(100, max(5, (int) ($request->integer('per_page') ?: 20)));
        $paginator = $query->paginate($perPage);

        $data = collect($paginator->items())->map(fn (User $u) => [
            'id' => $u->id,
            'nama' => $u->nama,
            'username' => $u->username,
            'email' => $u->email,
            'no_hp' => $u->no_hp,
            'role' => $u->role,
            'status' => $u->status,
            'is_verified' => (bool) $u->is_verified,
            'bookings_count' => $u->bookings_count,
            'created_at' => $u->created_at?->toIso8601String(),
        ])->all();

        return $this->paginatedResponse($paginator, $data, 'Berhasil memuat daftar pengguna.');
    }

    public function usersDestroy(int $id): JsonResponse
    {
        $user = User::whereIn('role', ['user', 'member'])->findOrFail($id);
        $user->delete();

        return $this->successResponse(null, 'Pengguna berhasil dihapus.');
    }

    // --- Admins ---
    public function adminsIndex(): JsonResponse
    {
        $admins = User::where('role', 'admin')->orderBy('id')->get()->map(fn (User $u) => [
            'id' => $u->id,
            'nama' => $u->nama,
            'username' => $u->username,
            'email' => $u->email,
            'no_hp' => $u->no_hp,
            'status' => $u->status,
            'created_at' => $u->created_at?->toIso8601String(),
        ]);

        return $this->successResponse($admins, 'Berhasil memuat daftar akun admin.');
    }

    public function adminsStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nama' => ['required', 'string', 'max:100'],
            'username' => ['required', 'string', 'min:3', 'max:50', 'alpha_dash', Rule::unique('users', 'username')],
            'email' => ['required', 'email', 'max:150', Rule::unique('users', 'email')],
            'password' => ['required', Password::min(8)],
            'no_hp' => ['nullable', 'string', 'max:25'],
        ]);

        $admin = new User();
        $admin->nama = $validated['nama'];
        $admin->username = $validated['username'];
        $admin->email = strtolower($validated['email']);
        $admin->password = Hash::make($validated['password']);
        $admin->no_hp = $validated['no_hp'] ?? null;
        $admin->role = 'admin';
        $admin->status = 'aktif';
        $admin->is_verified = true;
        $admin->save();

        return $this->successResponse([
            'id' => $admin->id,
            'nama' => $admin->nama,
            'username' => $admin->username,
            'email' => $admin->email,
            'role' => $admin->role,
            'status' => $admin->status,
        ], 'Akun admin baru berhasil ditambahkan.', 201);
    }

    public function adminsUpdate(Request $request, int $id): JsonResponse
    {
        $admin = User::where('role', 'admin')->findOrFail($id);

        $validated = $request->validate([
            'nama' => ['sometimes', 'required', 'string', 'max:100'],
            'username' => ['sometimes', 'required', 'string', 'min:3', 'max:50', 'alpha_dash', Rule::unique('users', 'username')->ignore($admin->id)],
            'email' => ['sometimes', 'required', 'email', 'max:150', Rule::unique('users', 'email')->ignore($admin->id)],
            'password' => ['nullable', Password::min(8)],
            'no_hp' => ['sometimes', 'nullable', 'string', 'max:25'],
            'status' => ['sometimes', Rule::in(['aktif', 'nonaktif'])],
        ]);

        if (isset($validated['nama'])) {
            $admin->nama = $validated['nama'];
        }
        if (isset($validated['username'])) {
            $admin->username = $validated['username'];
        }
        if (isset($validated['email'])) {
            $admin->email = strtolower($validated['email']);
        }
        if (! empty($validated['password'])) {
            $admin->password = Hash::make($validated['password']);
        }
        if (array_key_exists('no_hp', $validated)) {
            $admin->no_hp = $validated['no_hp'];
        }
        if (isset($validated['status'])) {
            if ($admin->id === $request->user()->id && $validated['status'] === 'nonaktif') {
                return $this->errorResponse('Anda tidak dapat menonaktifkan akun Anda sendiri.', 422);
            }
            $admin->status = $validated['status'];
        }
        $admin->save();

        return $this->successResponse([
            'id' => $admin->id,
            'nama' => $admin->nama,
            'username' => $admin->username,
            'email' => $admin->email,
            'status' => $admin->status,
        ], 'Akun admin berhasil diperbarui.');
    }

    public function adminsDestroy(Request $request, int $id): JsonResponse
    {
        if ($id === $request->user()->id) {
            return $this->errorResponse('Anda tidak dapat menghapus akun admin Anda sendiri.', 422);
        }

        $admin = User::where('role', 'admin')->findOrFail($id);
        $admin->delete();

        return $this->successResponse(null, 'Akun admin berhasil dihapus.');
    }

    // --- Web Config ---
    public function webConfigShow(): JsonResponse
    {
        $config = WebConfig::firstOrCreate([], [
            'total_lapangan' => 4,
            'jam_operasional' => 'Senin–Sabtu 07:00–23:00 | Minggu 08:00–22:00',
            'min_dp_persen' => 50,
        ]);

        return $this->successResponse(new WebConfigResource($config), 'Berhasil memuat konfigurasi website.');
    }

    public function webConfigUpdate(Request $request): JsonResponse
    {
        $config = WebConfig::firstOrCreate([], [
            'total_lapangan' => 4,
            'jam_operasional' => 'Senin–Sabtu 07:00–23:00 | Minggu 08:00–22:00',
            'min_dp_persen' => 50,
        ]);

        $validated = $request->validate([
            'total_lapangan' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'jam_operasional' => ['sometimes', 'string', 'max:200'],
            'min_dp_persen' => ['sometimes', 'integer', 'min:10', 'max:100'],
        ]);

        $config->update($validated);

        return $this->successResponse(new WebConfigResource($config->fresh()), 'Konfigurasi website berhasil diperbarui.');
    }

    // --- Fasilitas ---
    public function fasilitasIndex(): JsonResponse
    {
        return $this->successResponse(FasilitasResource::collection(Fasilitas::orderBy('id')->get()), 'Berhasil memuat fasilitas.');
    }

    public function fasilitasStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'icon' => ['required', 'string', 'max:60'],
            'nama' => ['required', 'string', 'max:100'],
            'deskripsi' => ['nullable', 'string', 'max:255'],
        ]);

        $item = Fasilitas::create($validated);

        return $this->successResponse(new FasilitasResource($item), 'Fasilitas berhasil ditambahkan.', 201);
    }

    public function fasilitasUpdate(Request $request, int $id): JsonResponse
    {
        $item = Fasilitas::findOrFail($id);
        $validated = $request->validate([
            'icon' => ['sometimes', 'string', 'max:60'],
            'nama' => ['sometimes', 'string', 'max:100'],
            'deskripsi' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        $item->update($validated);

        return $this->successResponse(new FasilitasResource($item->fresh()), 'Fasilitas berhasil diperbarui.');
    }

    public function fasilitasDestroy(int $id): JsonResponse
    {
        Fasilitas::findOrFail($id)->delete();

        return $this->successResponse(null, 'Fasilitas berhasil dihapus.');
    }

    // --- FAQ ---
    public function faqIndex(): JsonResponse
    {
        return $this->successResponse(FaqResource::collection(Faq::orderBy('id')->get()), 'Berhasil memuat FAQ.');
    }

    public function faqStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pertanyaan' => ['required', 'string', 'max:500'],
            'jawaban' => ['required', 'string', 'max:2000'],
        ]);

        $item = Faq::create($validated);

        return $this->successResponse(new FaqResource($item), 'FAQ berhasil ditambahkan.', 201);
    }

    public function faqUpdate(Request $request, int $id): JsonResponse
    {
        $item = Faq::findOrFail($id);
        $validated = $request->validate([
            'pertanyaan' => ['sometimes', 'string', 'max:500'],
            'jawaban' => ['sometimes', 'string', 'max:2000'],
        ]);

        $item->update($validated);

        return $this->successResponse(new FaqResource($item->fresh()), 'FAQ berhasil diperbarui.');
    }

    public function faqDestroy(int $id): JsonResponse
    {
        Faq::findOrFail($id)->delete();

        return $this->successResponse(null, 'FAQ berhasil dihapus.');
    }
}
