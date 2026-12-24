'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { cn } from 'cn';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Send,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { RequireAuth } from '@/components/auth/RequireAuth';
import {
  HoldCountdownBanner,
  PaymentInstructionCard,
} from '@/components/booking/BookingShared';
import { PublicShell } from '@/components/layout/PublicShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ApiError, api } from '@/lib/api';
import { formatRupiah } from '@/lib/format';
import { useCart } from '@/stores/cart-context';
import type { HoldPaymentResult } from '@/types/api';
import {
  CHECKOUT_PRODUK_STORAGE_KEY,
  type SelectedCheckoutProduk,
} from '../produk-tambahan/page';

function CheckoutPaymentContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { bookings, grandTotalSewa, remainingSeconds, activeHold } = useCart();

  const [selectedProduk, setSelectedProduk] = useState<SelectedCheckoutProduk[]>(
    []
  );
  const [metode, setMetode] = useState<'qris' | 'bca' | 'mandiri'>('qris');
  const [paymentType, setPaymentType] = useState<'dp' | 'lunas'>('dp');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] =
    useState<HoldPaymentResult | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = window.sessionStorage.getItem(CHECKOUT_PRODUK_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as SelectedCheckoutProduk[];
          if (Array.isArray(parsed)) {
            setSelectedProduk(parsed);
          }
        }
      } catch {
        // ignore
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!submittedResult && activeHold && bookings.length === 0) {
      toast.warning(
        'Waktu hold berakhir atau keranjang kosong. Silakan pilih ulang jadwal.'
      );
      router.replace('/lapangan');
    }
  }, [activeHold, bookings.length, router, submittedResult]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) {
      return;
    }
    const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
    if (!allowed.includes(picked.type)) {
      toast.error('Format file harus JPG, PNG, atau PDF.');
      return;
    }
    if (picked.size > 5 * 1024 * 1024) {
      toast.error('Ukuran file maksimal 5MB.');
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setFile(picked);
    if (picked.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(picked));
    } else {
      setPreviewUrl(null);
    }
  };

  const produkTotal = useMemo(
    () => selectedProduk.reduce((sum, p) => sum + p.harga * p.qty, 0),
    [selectedProduk]
  );
  const grandTotal = grandTotalSewa + produkTotal;
  const dpEstimate = Math.round(grandTotal * 0.5);
  const payNowEstimate = paymentType === 'dp' ? dpEstimate : grandTotal;

  const handleSubmit = async () => {
    if (!file) {
      toast.error('Silakan unggah bukti pembayaran terlebih dahulu.');
      return;
    }

    const formData = new FormData();
    bookings.forEach((b) => {
      formData.append('booking_ids[]', String(b.id));
    });
    selectedProduk.forEach((item, index) => {
      formData.append(`produk[${index}][produk_id]`, String(item.produk_id));
      formData.append(`produk[${index}][qty]`, String(item.qty));
    });
    formData.append('metode_pembayaran', metode);
    formData.append('payment_type', paymentType);
    formData.append('bukti_pembayaran', file);

    setIsSubmitting(true);
    try {
      const res = await api.post<HoldPaymentResult>(
        '/bookings/hold/payment',
        formData
      );
      try {
        window.sessionStorage.removeItem(CHECKOUT_PRODUK_STORAGE_KEY);
      } catch {
        // ignore
      }
      setSubmittedResult(res.data);
      await queryClient.invalidateQueries({
        queryKey: ['bookings', 'active-hold'],
      });
      await queryClient.invalidateQueries({ queryKey: ['me', 'bookings'] });
      await queryClient.invalidateQueries({ queryKey: ['lapangan', 'slots'] });
      toast.success('Pembayaran berhasil dikirim! Menunggu verifikasi Admin.');
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal mengirim pembayaran.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedResult) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-lg"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 font-heading text-2xl font-extrabold text-slate-900">
            Bukti Pembayaran Terkirim!
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Pesanan Anda sedang menunggu verifikasi Admin. Anda dapat memantau
            status & mengunduh QR Tiket di halaman Riwayat.
          </p>

          <div className="mt-6 space-y-2 rounded-2xl bg-slate-50 p-4 text-left text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Total Sewa Lapangan</span>
              <span className="font-semibold">
                {formatRupiah(submittedResult.total_sewa)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Produk Tambahan</span>
              <span className="font-semibold">
                {formatRupiah(submittedResult.total_produk)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
              <span>Grand Total Tagihan</span>
              <span>{formatRupiah(submittedResult.grand_total)}</span>
            </div>
            <div className="flex justify-between font-bold text-[#0b63d6]">
              <span>
                Nominal Dibayar (
                {submittedResult.payment_type === 'dp' ? 'DP 50%' : 'Lunas'})
              </span>
              <span>{formatRupiah(submittedResult.amount_submitted)}</span>
            </div>
            {submittedResult.remaining_estimate > 0 && (
              <div className="flex justify-between font-semibold text-amber-700">
                <span>Sisa Pelunasan di Lapangan</span>
                <span>{formatRupiah(submittedResult.remaining_estimate)}</span>
              </div>
            )}
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button size="lg" render={<Link href="/riwayat" />}>
              Lihat Riwayat & Status
            </Button>
            <Button
              variant="outline"
              size="lg"
              render={<Link href="/dashboard" />}
            >
              Ke Dashboard
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge className="mb-2 bg-[#e7f0ff] text-[#094ea8]">
            Langkah 2 dari 2 · Pembayaran
          </Badge>
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Konfirmasi & Upload Bukti Pembayaran
          </h1>
        </div>
        <Button
          variant="outline"
          size="sm"
          render={<Link href="/checkout/produk-tambahan" />}
        >
          <ArrowLeft />
          Kembali ke Produk
        </Button>
      </div>

      {remainingSeconds > 0 && (
        <HoldCountdownBanner
          remainingSeconds={remainingSeconds}
          label="Batas Waktu Pembayaran Hold"
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Pilih Tipe Bayar: DP 50% vs Lunas */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="font-heading text-base font-bold text-slate-900">
              1. Pilih Skema Pembayaran
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  key: 'dp' as const,
                  title: 'Bayar DP 50% Dulu',
                  amount: dpEstimate,
                  desc: `Sisa ${formatRupiah(grandTotal - dpEstimate)} dilunasi di resepsionis.`,
                },
                {
                  key: 'lunas' as const,
                  title: 'Bayar Lunas 100%',
                  amount: grandTotal,
                  desc: 'Langsung lunas tanpa sisa tagihan di lokasi.',
                },
              ].map((opt) => {
                const active = paymentType === opt.key;
                return (
                  <motion.button
                    key={opt.key}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setPaymentType(opt.key)}
                    className={cn(
                      'flex cursor-pointer flex-col items-start rounded-2xl border p-4 text-left transition-all',
                      active
                        ? 'border-[#0b63d6] bg-[#e7f0ff]/75 shadow-sm ring-2 ring-[#0b63d6]/25'
                        : 'border-slate-200 bg-white hover:border-[#0b63d6]/40'
                    )}
                  >
                    <span className="font-heading text-sm font-bold text-slate-900">
                      {opt.title}
                    </span>
                    <span className="mt-1 font-heading text-lg font-extrabold text-[#0b63d6]">
                      {formatRupiah(opt.amount)}
                    </span>
                    <span className="mt-1 text-xs text-slate-500">
                      {opt.desc}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Metode Transfer / QRIS */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <h2 className="mb-4 font-heading text-base font-bold text-slate-900">
              2. Pilih Metode Transfer
            </h2>
            <PaymentInstructionCard method={metode} onSelect={setMetode} />
          </div>

          {/* Upload Bukti */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <Label className="font-heading text-base font-bold text-slate-900">
              3. Upload Bukti Transfer / QRIS (JPG, PNG, atau PDF maks. 5MB)
            </Label>

            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#0b63d6]/30 bg-[#f8fbff] p-6 text-center transition hover:border-[#0b63d6] hover:bg-[#e7f0ff]/40">
              <Upload className="h-8 w-8 text-[#0b63d6]" />
              <span className="mt-2 text-sm font-semibold text-slate-800">
                {file ? file.name : 'Klik untuk memilih file bukti bayar'}
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Disimpan aman di disk privat SportField
              </span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.pdf"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {previewUrl && (
              <div className="sf-animate-pop mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <p className="mb-2 text-xs font-semibold text-slate-600">
                  Preview Bukti Pembayaran:
                </p>
                <img
                  src={previewUrl}
                  alt="Preview bukti bayar"
                  className="max-h-64 rounded-xl object-contain"
                />
              </div>
            )}

            {file && !previewUrl && (
              <div className="sf-animate-pop mt-4 flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-700">
                <FileText className="h-4 w-4 text-[#0b63d6]" />
                <span>{file.name} (PDF siap diunggah)</span>
              </div>
            )}
          </div>
        </div>

        {/* Ringkasan Final */}
        <div className="lg:col-span-4">
          <div className="sticky top-22 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="font-heading text-base font-bold text-slate-900">
              Total Pembayaran
            </h2>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Sewa Lapangan</span>
                <span>{formatRupiah(grandTotalSewa)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Produk Tambahan</span>
                <span>{formatRupiah(produkTotal)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold text-slate-900">
                <span>Grand Total</span>
                <span>{formatRupiah(grandTotal)}</span>
              </div>
              <div className="flex justify-between rounded-xl bg-[#e7f0ff] p-3 font-heading text-sm font-extrabold text-[#0b63d6]">
                <span>Yang Dibayar Sekarang</span>
                <span>{formatRupiah(payNowEstimate)}</span>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                Nominal final dihitung dan divalidasi ulang secara ketat oleh
                backend Laravel.
              </span>
            </div>

            <Button
              size="lg"
              loading={isSubmitting}
              loadingText="Mengirim Pembayaran..."
              onClick={handleSubmit}
              disabled={!file || bookings.length === 0}
              className="mt-5 w-full"
            >
              <Send />
              Kirim Bukti Pembayaran
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPaymentPage() {
  return (
    <PublicShell>
      <RequireAuth>
        <CheckoutPaymentContent />
      </RequireAuth>
    </PublicShell>
  );
}
