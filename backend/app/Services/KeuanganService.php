<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Keuangan;
use App\Models\Member;
use App\Models\Pembayaran;
use App\Models\Pengeluaran;

class KeuanganService
{
    /**
     * Catat pembayaran booking yang sudah valid ke tabel keuangans (idempotent: 1 entri per pembayaran).
     */
    public function recordBookingPayment(Pembayaran $pembayaran, Booking $booking, ?int $actorId = null): Keuangan
    {
        $existing = Keuangan::where('pembayaran_id', $pembayaran->id)->first();
        if ($existing) {
            return $existing;
        }

        $sumber = $pembayaran->tipe === 'DP' ? 'DP' : 'Pelunasan';
        $kategori = $booking->tipe_booking === 'manual' ? 'Booking Walk-In' : 'Booking Reguler';
        $keterangan = sprintf(
            '%s %s (%s) - %s',
            $sumber,
            $booking->kode_booking,
            $booking->lapangan?->nama_lapangan ?? 'Lapangan',
            strtoupper($pembayaran->method ?? 'tunai')
        );

        return Keuangan::create([
            'tanggal' => now()->toDateString(),
            'jenis' => 'pemasukan',
            'kategori' => $kategori,
            'keterangan' => $keterangan,
            'jumlah' => round((float) $pembayaran->amount, 2),
            'sumber' => $sumber,
            'booking_id' => $booking->id,
            'pembayaran_id' => $pembayaran->id,
            'pengeluaran_id' => null,
            'updated_by' => $actorId,
        ]);
    }

    /**
     * Catat pemasukan aktivasi membership ke tabel keuangans.
     */
    public function recordMemberPayment(Member $member, ?int $actorId = null): Keuangan
    {
        $tag = "[{$member->kode_member}]";
        $existing = Keuangan::where('kategori', 'Membership')
            ->where('keterangan', 'like', "%{$tag}%")
            ->first();

        if ($existing) {
            return $existing;
        }

        return Keuangan::create([
            'tanggal' => now()->toDateString(),
            'jenis' => 'pemasukan',
            'kategori' => 'Membership',
            'keterangan' => "Aktivasi Member {$tag} - {$member->durasi_bulan} bulan ({$member->user?->nama})",
            'jumlah' => round((float) $member->total_bayar, 2),
            'sumber' => 'Pelunasan',
            'booking_id' => null,
            'pembayaran_id' => null,
            'pengeluaran_id' => null,
            'updated_by' => $actorId,
        ]);
    }

    /**
     * Sinkronkan data pengeluaran ke tabel keuangans (create / update).
     * Wajib dipanggil di dalam DB::transaction().
     */
    public function syncPengeluaran(Pengeluaran $pengeluaran, ?int $actorId = null): Keuangan
    {
        return Keuangan::updateOrCreate(
            ['pengeluaran_id' => $pengeluaran->id],
            [
                'tanggal' => $pengeluaran->tanggal->toDateString(),
                'jenis' => 'pengeluaran',
                'kategori' => $pengeluaran->kategori,
                'keterangan' => $pengeluaran->keterangan ?: $pengeluaran->kategori,
                'jumlah' => round((float) $pengeluaran->jumlah, 2),
                'sumber' => 'Pengeluaran',
                'booking_id' => null,
                'pembayaran_id' => null,
                'updated_by' => $actorId,
            ]
        );
    }
}
