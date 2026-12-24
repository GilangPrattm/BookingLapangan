<?php

namespace App\Console\Commands;

use App\Models\Member;
use App\Models\MemberJadwal;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class DeactivateExpiredMembers extends Command
{
    protected $signature = 'members:deactivate-expired';

    protected $description = 'Menonaktifkan paket member yang melewati tanggal_berakhir dan mengembalikan role ke user.';

    public function handle(): int
    {
        $today = now()->toDateString();

        $count = DB::transaction(function () use ($today) {
            $expiredMembers = Member::where('status', 'aktif')
                ->whereDate('tanggal_berakhir', '<', $today)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($expiredMembers->isEmpty()) {
                return 0;
            }

            $memberIds = $expiredMembers->pluck('id')->all();
            $userIds = $expiredMembers->pluck('user_id')->unique()->values()->all();

            Member::whereIn('id', $memberIds)->update(['status' => 'nonaktif']);
            MemberJadwal::whereIn('member_id', $memberIds)
                ->whereIn('status', ['pending', 'aktif'])
                ->update(['status' => 'nonaktif']);

            foreach ($userIds as $userId) {
                $stillHasActive = Member::where('user_id', $userId)
                    ->where('status', 'aktif')
                    ->whereDate('tanggal_berakhir', '>=', $today)
                    ->exists();

                if (! $stillHasActive) {
                    User::where('id', $userId)
                        ->where('role', 'member')
                        ->update(['role' => 'user']);
                }
            }

            return count($memberIds);
        });

        $this->info("Berhasil menonaktifkan {$count} paket member yang sudah berakhir.");

        return self::SUCCESS;
    }
}
