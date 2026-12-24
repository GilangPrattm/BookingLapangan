'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { cn } from 'cn';
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Lock,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { formatCountdown, formatRupiah, formatTanggalPendek } from '@/lib/format';
import { useCart } from '@/stores/cart-context';

export function CartDrawer() {
  const router = useRouter();
  const {
    drawerOpen,
    setDrawerOpen,
    isAuthenticated,
    bookings,
    guestItems,
    totalSlotsCount,
    grandTotalSewa,
    remainingSeconds,
    isMutating,
    unholdSlot,
    cancelAllHold,
  } = useCart();

  const isCriticalTime = remainingSeconds > 0 && remainingSeconds <= 60;

  const handleCheckout = () => {
    setDrawerOpen(false);
    if (!isAuthenticated) {
      router.push('/login?redirect=/lapangan');
      return;
    }
    router.push('/checkout/produk-tambahan');
  };

  return (
    <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 border-l border-slate-200/80 bg-[#f6f8fb] p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-slate-200/80 bg-white px-5 py-4 pr-12">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="flex items-center gap-2 font-heading text-lg text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#e7f0ff] text-[#0b63d6]">
                <ShoppingBag className="h-4 w-4" />
              </span>
              Keranjang Jadwal
              {totalSlotsCount > 0 && (
                <span className="sf-animate-pop inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0b63d6] px-1.5 text-xs font-bold text-white">
                  {totalSlotsCount}
                </span>
              )}
            </SheetTitle>
          </div>
          <SheetDescription className="text-xs text-slate-500">
            {isAuthenticated
              ? 'Slot yang Anda klik otomatis dikunci selama 7 menit agar tidak diambil pengguna lain.'
              : 'Login terlebih dahulu agar slot yang Anda pilih langsung dikunci oleh server.'}
          </SheetDescription>

          {isAuthenticated && totalSlotsCount > 0 && remainingSeconds > 0 && (
            <div
              className={cn(
                'sf-animate-pop mt-2.5 flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors',
                isCriticalTime
                  ? 'animate-pulse border-red-300 bg-red-50 text-red-700'
                  : 'border-[#0b63d6]/25 bg-[#e7f0ff] text-[#094ea8]'
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5" />
                Kunci Slot Aktif
              </span>
              <span className="font-mono text-sm font-bold tracking-wider">
                {formatCountdown(remainingSeconds)}
              </span>
            </div>
          )}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {totalSlotsCount === 0 ? (
            <div className="sf-animate-fade-up flex h-full min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/80 p-6 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e7f0ff] text-[#0b63d6] sf-animate-float">
                <CalendarDays className="h-7 w-7" />
              </div>
              <h3 className="font-heading text-base font-bold text-slate-900">
                Belum ada slot dipilih
              </h3>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
                Pilih lapangan dan jam bermain Anda. Klik satu slot akan langsung
                mengunci jadwal selama 7 menit.
              </p>
              <Button
                className="mt-5"
                onClick={() => {
                  setDrawerOpen(false);
                  router.push('/lapangan');
                }}
              >
                Pilih Jadwal Sekarang
                <ArrowRight className="group-hover/button:translate-x-1" />
              </Button>
            </div>
          ) : isAuthenticated ? (
            <div className="space-y-3">
              {bookings.map((group) => (
                <div
                  key={group.id}
                  className="sf-animate-fade-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
                >
                  <div className="mb-2.5 flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div>
                      <p className="font-heading text-sm font-bold text-slate-900">
                        {group.nama_lapangan ?? `Lapangan #${group.lapangan_id}`}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                        <CalendarDays className="h-3.5 w-3.5 text-[#0b63d6]" />
                        {formatTanggalPendek(group.tanggal)}
                      </p>
                    </div>
                    <span className="rounded-lg bg-[#e7f0ff] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#094ea8]">
                      {group.kode_booking}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {group.slots.map((slot) => (
                      <div
                        key={slot.jadwal_waktu_id}
                        className="group/slot flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 transition-colors hover:border-[#0b63d6]/30 hover:bg-[#e7f0ff]/40"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#0b63d6] shadow-2xs">
                            <Clock className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <p className="font-mono text-xs font-semibold text-slate-800">
                              {slot.jam}
                            </p>
                            <p className="text-[11px] font-semibold text-emerald-600">
                              {formatRupiah(slot.harga)}
                            </p>
                          </div>
                        </div>

                        <Button
                          variant="ghost"
                          size="icon-xs"
                          disabled={isMutating}
                          onClick={() =>
                            unholdSlot({
                              lapangan_id: group.lapangan_id,
                              tanggal: group.tanggal,
                              jadwal_waktu_id: slot.jadwal_waktu_id,
                            })
                          }
                          aria-label={`Lepas slot ${slot.jam}`}
                          className="text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {guestItems.map((item) => (
                <div
                  key={`${item.lapangan_id}-${item.tanggal}-${item.jadwal_waktu_id}`}
                  className="sf-animate-fade-up flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                >
                  <div>
                    <p className="font-heading text-sm font-bold text-slate-900">
                      {item.nama_lapangan}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatTanggalPendek(item.tanggal)} · {item.jam}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-emerald-600">
                      {formatRupiah(item.harga)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() =>
                      unholdSlot({
                        lapangan_id: item.lapangan_id,
                        tanggal: item.tanggal,
                        jadwal_waktu_id: item.jadwal_waktu_id,
                      })
                    }
                    className="text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {totalSlotsCount > 0 && (
          <div className="border-t border-slate-200/80 bg-white px-5 py-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Estimasi Total Sewa ({totalSlotsCount} sesi)
              </span>
              <span className="font-heading text-lg font-extrabold text-[#0b63d6]">
                {formatRupiah(grandTotalSewa)}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                size="lg"
                className="w-full"
                onClick={handleCheckout}
                disabled={isMutating}
              >
                {isAuthenticated ? (
                  <>
                    Lanjut ke Produk & Pembayaran
                    <ArrowRight className="group-hover/button:translate-x-1" />
                  </>
                ) : (
                  <>
                    <Sparkles />
                    Login untuk Kunci & Bayar
                  </>
                )}
              </Button>

              <div className="flex items-center justify-between gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-slate-500 hover:text-slate-800"
                  render={<Link href="/lapangan" />}
                  onClick={() => setDrawerOpen(false)}
                >
                  + Tambah Slot
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isMutating}
                  onClick={cancelAllHold}
                  className="text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  Lepas Semua Slot
                </Button>
              </div>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
