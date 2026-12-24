<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\JadwalDetail;
use App\Models\JadwalWaktu;
use App\Models\Lapangan;
use App\Models\Member;
use App\Models\MemberJadwal;
use App\Models\User;
use App\Services\KeuanganService;
use App\Services\MemberService;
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

class AdminMemberController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly KeuanganService $keuanganService,
        private readonly PricingService $pricingService,
        private readonly MemberService $memberService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Member::with(['user:id,nama,username,email,no_hp,role', 'lapangan:id,nama_lapangan', 'memberJadwals'])
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 WHEN status = 'aktif' THEN 1 ELSE 2 END")
            ->latest('id');

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $perPage = min(100, max(5, (int) ($request->integer('per_page') ?: 15)));
        $paginator = $query->paginate($perPage);

        $data = collect($paginator->items())->map(fn (Member $m) => [
            'id' => $m->id,
            'kode_member' => $m->kode_member,
            'user' => $m->user ? [
                'id' => $m->user->id,
                'nama' => $m->user->nama,
                'username' => $m->user->username,
                'email' => $m->user->email,
                'no_hp' => $m->user->no_hp,
            ] : null,
            'lapangan' => $m->lapangan ? [
                'id' => $m->lapangan->id,
                'nama_lapangan' => $m->lapangan->nama_lapangan,
            ] : null,
            'durasi_bulan' => $m->durasi_bulan,
            'tanggal_mulai' => $m->tanggal_mulai?->toDateString(),
            'tanggal_berakhir' => $m->tanggal_berakhir?->toDateString(),
            'method' => $m->method,
            'total_bayar' => (float) $m->total_bayar,
            'status' => $m->status,
            'alasan_penolakan' => $m->alasan_penolakan,
            'bukti_pembayaran_url' => $m->bukti_pembayaran ? url('/api/v1/files/bukti-pembayaran/'.$m->bukti_pembayaran) : null,
            'total_sesi' => $m->memberJadwals->count(),
            'created_at' => $m->created_at?->toIso8601String(),
        ])->all();

        return $this->paginatedResponse($paginator, $data, 'Berhasil memuat daftar member.');
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'lapangan_id' => ['required', 'integer', 'exists:lapangans,id'],
            'durasi_bulan' => ['required', 'integer', Rule::in([1, 2, 3])],
            'tanggal_mulai' => ['required', 'date_format:Y-m-d'],
            'method' => ['sometimes', Rule::in(['tunai', 'qris', 'bank_transfer'])],
        ]);

        $admin = $request->user();

        $member = DB::transaction(function () use ($validated, $admin) {
            $user = User::lockForUpdate()->findOrFail($validated['user_id']);
            $lapangan = Lapangan::where('status', 'aktif')->find($validated['lapangan_id']);
            if (! $lapangan) {
                throw new UnprocessableEntityHttpException('Lapangan tidak ditemukan atau nonaktif.');
            }

            $quota = MemberService::PACKAGE_QUOTAS[$validated['durasi_bulan']] ?? 4;
            $totalBayar = round((float) $lapangan->harga_per_jam_member * $quota, 2);
            $start = Carbon::createFromFormat('Y-m-d', $validated['tanggal_mulai'])->startOfDay();
            $end = $start->copy()->addMonths($validated['durasi_bulan'])->subDay();

            $member = Member::create([
                'kode_member' => 'TEMP-'.Str::upper(Str::random(10)),
                'user_id' => $user->id,
                'lapangan_id' => $lapangan->id,
                'durasi_bulan' => $validated['durasi_bulan'],
                'tanggal_mulai' => $start->toDateString(),
                'tanggal_berakhir' => $end->toDateString(),
                'bukti_pembayaran' => null,
                'method' => $validated['method'] ?? 'tunai',
                'total_bayar' => $totalBayar,
                'status' => 'aktif',
            ]);
            $member->kode_member = $this->pricingService->generateKodeMember($member->id);
            $member->save();

            if ($user->role === 'user') {
                $user->role = 'member';
                $user->save();
            }

            $member->setRelation('user', $user);
            $this->keuanganService->recordMemberPayment($member, $admin->id);

            return $member;
        });

        return $this->successResponse([
            'id' => $member->id,
            'kode_member' => $member->kode_member,
            'status' => $member->status,
            'total_bayar' => (float) $member->total_bayar,
            'tanggal_mulai' => $member->tanggal_mulai?->toDateString(),
            'tanggal_berakhir' => $member->tanggal_berakhir?->toDateString(),
        ], 'Member manual berhasil ditambahkan dan diaktifkan.', 201);
    }

    public function validateMember(Request $request, int $id): JsonResponse
    {
        $admin = $request->user();

        $member = DB::transaction(function () use ($id, $admin) {
            $member = Member::with(['user', 'memberJadwals'])->where('id', $id)->lockForUpdate()->firstOrFail();

            if ($member->status !== 'pending') {
                throw new UnprocessableEntityHttpException('Hanya pendaftaran member berstatus pending yang dapat divalidasi.');
            }

            $member->status = 'aktif';
            $member->alasan_penolakan = null;
            $member->save();

            MemberJadwal::where('member_id', $member->id)
                ->where('status', 'pending')
                ->update(['status' => 'aktif']);

            $detailIds = $member->memberJadwals->pluck('jadwal_detail_id')->filter()->all();
            if (! empty($detailIds)) {
                JadwalDetail::whereIn('id', $detailIds)->update(['status' => 'dibooking']);
            }

            if ($member->user && $member->user->role === 'user') {
                $member->user->role = 'member';
                $member->user->save();
            }

            $this->keuanganService->recordMemberPayment($member, $admin->id);

            return $member;
        });

        return $this->successResponse([
            'id' => $member->id,
            'kode_member' => $member->kode_member,
            'status' => $member->status,
            'user_role' => $member->user?->fresh()->role,
        ], 'Member berhasil diaktifkan dan tercatat di laporan keuangan.');
    }

    public function rejectMember(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'alasan_penolakan' => ['required', 'string', 'min:3', 'max:500'],
        ], [
            'alasan_penolakan.required' => 'Alasan penolakan membership wajib diisi.',
        ]);

        $member = DB::transaction(function () use ($id, $validated) {
            $member = Member::with('memberJadwals')->where('id', $id)->lockForUpdate()->firstOrFail();

            if ($member->status !== 'pending') {
                throw new UnprocessableEntityHttpException('Hanya pendaftaran member berstatus pending yang dapat ditolak.');
            }

            $detailIds = $member->memberJadwals->pluck('jadwal_detail_id')->filter()->all();
            if (! empty($detailIds)) {
                JadwalDetail::whereIn('id', $detailIds)->update([
                    'status' => 'tersedia',
                    'booking_id' => null,
                    'member_jadwal_id' => null,
                ]);
            }

            MemberJadwal::where('member_id', $member->id)->update([
                'status' => 'nonaktif',
                'jadwal_detail_id' => null,
            ]);

            $member->status = 'ditolak';
            $member->alasan_penolakan = $validated['alasan_penolakan'];
            $member->save();

            return $member;
        });

        return $this->successResponse([
            'id' => $member->id,
            'kode_member' => $member->kode_member,
            'status' => $member->status,
            'alasan_penolakan' => $member->alasan_penolakan,
        ], 'Pendaftaran member ditolak dan seluruh slot jadwal telah dilepas.');
    }

    public function jadwalIndex(Request $request): JsonResponse
    {
        $query = MemberJadwal::with(['member.user:id,nama,username', 'lapangan:id,nama_lapangan'])
            ->orderByDesc('tanggal_booking')
            ->orderBy('jam_mulai');

        if ($request->filled('member_id')) {
            $query->where('member_id', (int) $request->input('member_id'));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $perPage = min(100, max(5, (int) ($request->integer('per_page') ?: 20)));
        $paginator = $query->paginate($perPage);

        $data = collect($paginator->items())->map(fn (MemberJadwal $mj) => [
            'id' => $mj->id,
            'member_id' => $mj->member_id,
            'kode_member' => $mj->member?->kode_member,
            'nama_user' => $mj->member?->user?->nama,
            'nama_lapangan' => $mj->lapangan?->nama_lapangan,
            'tanggal_booking' => $mj->tanggal_booking?->toDateString(),
            'jam_display' => substr($mj->jam_mulai, 0, 5).' - '.substr($mj->jam_selesai, 0, 5),
            'harga_per_jam_member' => (float) $mj->harga_per_jam_member,
            'status' => $mj->status,
        ])->all();

        return $this->paginatedResponse($paginator, $data, 'Berhasil memuat jadwal member.');
    }

    public function jadwalStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'member_id' => ['required', 'integer', 'exists:members,id'],
            'tanggal_booking' => ['required', 'date_format:Y-m-d'],
            'jadwal_waktu_id' => ['required', 'integer', 'exists:jadwal_waktus,id'],
        ]);

        $mj = DB::transaction(function () use ($validated) {
            $member = Member::with('lapangan')->where('id', $validated['member_id'])->lockForUpdate()->firstOrFail();

            if ($member->status !== 'aktif') {
                throw new UnprocessableEntityHttpException('Member harus berstatus aktif untuk menambah jadwal.');
            }

            $targetDate = Carbon::createFromFormat('Y-m-d', $validated['tanggal_booking'])->startOfDay();
            $start = Carbon::parse($member->tanggal_mulai)->startOfDay();
            $end = Carbon::parse($member->tanggal_berakhir)->startOfDay();

            if ($targetDate->lt($start) || $targetDate->gt($end)) {
                throw new UnprocessableEntityHttpException("Tanggal harus berada dalam masa aktif member ({$start->format('d/m/Y')} - {$end->format('d/m/Y')}).");
            }

            // Cek aturan 1 slot per minggu ISO
            $targetWeekKey = $targetDate->isoWeekYear.'-'.$targetDate->isoWeek;
            $existingJadwals = MemberJadwal::where('member_id', $member->id)
                ->whereIn('status', ['pending', 'aktif'])
                ->get(['tanggal_booking']);

            foreach ($existingJadwals as $ex) {
                $d = Carbon::parse($ex->tanggal_booking);
                if (($d->isoWeekYear.'-'.$d->isoWeek) === $targetWeekKey) {
                    throw new UnprocessableEntityHttpException('Member sudah memiliki jadwal pada minggu yang sama.');
                }
            }

            $waktu = JadwalWaktu::where('lapangan_id', $member->lapangan_id)->find($validated['jadwal_waktu_id']);
            if (! $waktu) {
                throw new UnprocessableEntityHttpException('Slot waktu tidak sesuai dengan lapangan member.');
            }

            $detailId = $this->memberService->ensureScheduleDetailExists(
                $member->lapangan_id,
                $validated['tanggal_booking'],
                $waktu
            );

            $jd = JadwalDetail::where('id', $detailId)->lockForUpdate()->firstOrFail();
            if ($jd->status !== 'tersedia') {
                throw new ConflictHttpException('Slot waktu yang dipilih sudah tidak tersedia.');
            }

            $mj = MemberJadwal::create([
                'member_id' => $member->id,
                'lapangan_id' => $member->lapangan_id,
                'tanggal_booking' => $validated['tanggal_booking'],
                'jam_mulai' => $waktu->jam_mulai,
                'jam_selesai' => $waktu->jam_selesai,
                'harga_per_jam_member' => (float) ($member->lapangan?->harga_per_jam_member ?? 0),
                'jadwal_detail_id' => $jd->id,
                'status' => 'aktif',
            ]);

            $jd->status = 'dibooking';
            $jd->member_jadwal_id = $mj->id;
            $jd->save();

            return $mj;
        });

        return $this->successResponse([
            'id' => $mj->id,
            'member_id' => $mj->member_id,
            'tanggal_booking' => $mj->tanggal_booking?->toDateString(),
            'jam_display' => substr($mj->jam_mulai, 0, 5).' - '.substr($mj->jam_selesai, 0, 5),
            'status' => $mj->status,
        ], 'Jadwal member berhasil ditambahkan.', 201);
    }
}
