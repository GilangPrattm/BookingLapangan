'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { cn } from 'cn';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { HoldCountdownBanner } from '@/components/booking/BookingShared';
import { PublicShell } from '@/components/layout/PublicShell';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { formatRupiah, formatTanggalPendek } from '@/lib/format';
import { useCart } from '@/stores/cart-context';
import type { Produk } from '@/types/api';

export const CHECKOUT_PRODUK_STORAGE_KEY = 'sportfield_checkout_produk';

export interface SelectedCheckoutProduk {
  produk_id: number;
  nama_produk: string;
  harga: number;
  qty: number;
}

function ProdukTambahanContent() {
  const router = useRouter();
  const {
    bookings,
    grandTotalSewa,
    remainingSeconds,
    activeHold,
    cancelAllHold,
    isMutating,
  } = useCart();

  const [qtyMap, setQtyMap] = useState<Record<number, number>>({});

  // Restore qty pilihan produk sebelumnya jika user kembali dari /checkout/pembayaran
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = window.sessionStorage.getItem(CHECKOUT_PRODUK_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as SelectedCheckoutProduk[];
        if (Array.isArray(parsed)) {
          const restored: Record<number, number> = {};
          parsed.forEach((p) => {
            if (p.produk_id && p.qty > 0) {
              restored[p.produk_id] = p.qty;
            }
          });
          setQtyMap(restored);
        }
      } catch {
        // ignore invalid storage
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Jika timer hold habis, arahkan balik ke /lapangan
  useEffect(() => {
    if (activeHold && bookings.length === 0) {
      toast.info('Belum ada slot aktif. Silakan pilih jadwal lapangan terlebih dahulu.');
      router.replace('/lapangan');
    }
  }, [activeHold, bookings.length, router]);

  const { data: produks = [], isLoading } = useQuery({
    queryKey: ['public', 'produk'],
    queryFn: async () => {
      const res = await api.get<Produk[]>('/produk');
      return res.data;
    },
    staleTime: 60_000,
  });

  const updateQty = (produkId: number, delta: number) => {
    setQtyMap((prev) => {
      const nextQty = Math.max(0, Math.min(50, (prev[produkId] ?? 0) + delta));
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[produkId];
        return copy;
      }
      return { ...prev, [produkId]: nextQty };
    });
  };

  const selectedList = useMemo<SelectedCheckoutProduk[]>(() => {
    return produks
      .filter((p) => (qtyMap[p.id] ?? 0) > 0)
      .map((p) => ({
        produk_id: p.id,
        nama_produk: p.nama_produk,
        harga: p.harga,
        qty: qtyMap[p.id] ?? 0,
      }));
  }, [produks, qtyMap]);

  const produkTotal = useMemo(
    () => selectedList.reduce((sum, item) => sum + item.harga * item.qty, 0),
    [selectedList]
  );

  const handleProceedPayment = () => {
    try {
      window.sessionStorage.setItem(
        CHECKOUT_PRODUK_STORAGE_KEY,
        JSON.stringify(selectedList)
      );
    } catch {
      // ignore storage error
    }
    router.push('/checkout/pembayaran');
  };

  const handleCancelAndExit = async () => {
    try {
      window.sessionStorage.removeItem(CHECKOUT_PRODUK_STORAGE_KEY);
    } catch {
      // ignore
    }
    await cancelAllHold();
    router.push('/lapangan');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header & Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge className="mb-2 bg-[#e7f0ff] text-[#094ea8]">
            Langkah 1 dari 2 · Checkout
          </Badge>
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Produk Tambahan & Sewa Alat
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Butuh shuttlecock, sewa raket, atau minuman? Tambahkan di sini atau
            langsung lanjut ke pembayaran.
          </p>
        </div>

        <AlertDialog>
          <AlertDialogTrigger
            render={
              <Button variant="destructive" size="sm" disabled={isMutating} />
            }
          >
            <Trash2 />
            Batalkan Hold & Keluar
          </AlertDialogTrigger>
          <AlertDialogContent className="rounded-3xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Lepas Semua Kunci Slot?</AlertDialogTitle>
              <AlertDialogDescription>
                Seluruh slot jadwal yang sedang Anda kunci akan dilepas dan dapat
                dipesan pengguna lain.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Tetap Lanjut</AlertDialogCancel>
              <AlertDialogAction onClick={handleCancelAndExit}>
                Ya, Batalkan Hold
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {remainingSeconds > 0 && (
        <HoldCountdownBanner
          remainingSeconds={remainingSeconds}
          label="Waktu Kunci Slot Anda"
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Kiri: Daftar Produk */}
        <div className="space-y-4 lg:col-span-8">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-36 rounded-2xl" />
              ))}
            </div>
          ) : produks.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              Belum ada produk tambahan tersedia. Langsung lanjut ke pembayaran.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {produks.map((produk) => {
                const qty = qtyMap[produk.id] ?? 0;
                return (
                  <motion.div
                    key={produk.id}
                    whileHover={{ y: -2 }}
                    className={cn(
                      'flex flex-col justify-between rounded-3xl border bg-white p-5 transition-all',
                      qty > 0
                        ? 'border-[#0b63d6] bg-[#f8fbff] shadow-sm ring-2 ring-[#0b63d6]/20'
                        : 'border-slate-200/80'
                    )}
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#e7f0ff] text-[#0b63d6]">
                        {produk.foto ? (
                          <img
                            src={produk.foto}
                            alt={produk.nama_produk}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Package className="h-6 w-6" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-heading text-sm font-bold text-slate-900">
                            {produk.nama_produk}
                          </h3>
                          {produk.kategori && (
                            <Badge variant="secondary" className="text-[10px]">
                              {produk.kategori}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                          {produk.deskripsi || 'Produk resmi SportField.'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="font-heading text-base font-extrabold text-[#0b63d6]">
                        {formatRupiah(produk.harga)}
                      </span>

                      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.85 }}
                          disabled={qty === 0}
                          onClick={() => updateQty(produk.id, -1)}
                          aria-label={`Kurangi ${produk.nama_produk}`}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-white text-slate-700 shadow-2xs disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </motion.button>
                        <span className="w-6 text-center font-mono text-sm font-bold text-slate-900">
                          {qty}
                        </span>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.85 }}
                          onClick={() => updateQty(produk.id, 1)}
                          aria-label={`Tambah ${produk.nama_produk}`}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-[#0b63d6] text-white shadow-2xs"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* Kanan: Ringkasan Hold */}
        <div className="lg:col-span-4">
          <div className="sticky top-22 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-slate-900">
              <ShoppingBag className="h-4 w-4 text-[#0b63d6]" />
              Ringkasan Pesanan
            </h2>

            <div className="mt-4 space-y-3 border-b border-slate-100 pb-4">
              {bookings.map((b) => (
                <div key={b.id} className="rounded-2xl bg-slate-50 p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>{b.nama_lapangan}</span>
                    <span className="text-[#0b63d6]">
                      {formatRupiah(b.total_amount)}
                    </span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                    <CalendarDays className="h-3 w-3" />
                    {formatTanggalPendek(b.tanggal)} · {b.slots.length} slot
                  </p>
                </div>
              ))}

              {selectedList.length > 0 && (
                <div className="space-y-1.5 pt-1 text-xs">
                  <p className="font-semibold text-slate-700">Produk Tambahan:</p>
                  {selectedList.map((item) => (
                    <div
                      key={item.produk_id}
                      className="flex items-center justify-between text-slate-600"
                    >
                      <span>
                        {item.nama_produk} x{item.qty}
                      </span>
                      <span className="font-semibold">
                        {formatRupiah(item.harga * item.qty)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-xs text-slate-500">
                <span>Subtotal Sewa Lapangan</span>
                <span>{formatRupiah(grandTotalSewa)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Subtotal Produk</span>
                <span>{formatRupiah(produkTotal)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 font-heading text-base font-extrabold text-slate-900">
                <span>Estimasi Total</span>
                <span className="text-[#0b63d6]">
                  {formatRupiah(grandTotalSewa + produkTotal)}
                </span>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <Button size="lg" className="w-full" onClick={handleProceedPayment}>
                Lanjut ke Pembayaran
                <ArrowRight className="group-hover/button:translate-x-1" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                render={<Link href="/lapangan" />}
              >
                <ArrowLeft />
                Ubah Pilihan Slot
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProdukTambahanPage() {
  return (
    <PublicShell>
      <RequireAuth>
        <ProdukTambahanContent />
      </RequireAuth>
    </PublicShell>
  );
}
