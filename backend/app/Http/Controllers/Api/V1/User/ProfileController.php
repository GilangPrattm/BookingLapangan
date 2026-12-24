<?php

namespace App\Http\Controllers\Api\V1\User;

use App\Http\Controllers\Controller;
use App\Http\Requests\User\UpdateProfileRequest;
use App\Http\Requests\User\UploadProfilePhotoRequest;
use App\Http\Resources\UserResource;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ProfileController extends Controller
{
    use ApiResponse;

    public function update(UpdateProfileRequest $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        // Email sengaja tidak dapat diubah melalui endpoint ini
        $user->nama = trim($validated['nama']);
        $user->username = trim($validated['username']);
        $user->no_hp = trim($validated['no_hp']);
        $user->pekerjaan = $validated['pekerjaan'] ?? null;
        $user->pekerjaan_lain = ($validated['pekerjaan'] ?? null) === 'Lainnya'
            ? trim((string) ($validated['pekerjaan_lain'] ?? ''))
            : null;
        $user->save();

        return $this->successResponse(
            new UserResource($user),
            'Profil berhasil diperbarui.'
        );
    }

    public function uploadPhoto(UploadProfilePhotoRequest $request): JsonResponse
    {
        $user = $request->user();
        $file = $request->file('foto_profil');

        $extension = strtolower($file->getClientOriginalExtension() ?: $file->extension() ?: 'jpg');
        $newFilename = 'user_'.$user->id.'_'.Str::uuid()->toString().'.'.$extension;

        Storage::disk('public')->putFileAs('profiles', $file, $newFilename);

        if ($user->foto_profil) {
            Storage::disk('public')->delete('profiles/'.$user->foto_profil);
        }

        $user->foto_profil = $newFilename;
        $user->save();

        return $this->successResponse(
            new UserResource($user),
            'Foto profil berhasil diperbarui.'
        );
    }
}
