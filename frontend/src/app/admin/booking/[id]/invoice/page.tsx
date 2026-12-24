'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer } from 'lucide-react';
import { SportFieldLogo } from '@/components/brand/SportFieldLogo';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { formatRupiah, formatTanggalIndo } from '@/lib/format';
import type { AdminInvoiceData } from '@/types/admin';

export default function AdminBookingInvoicePage() {
  const { id } = useParams<{ id: string }>();

  const { data: invoice, isLoading } = useQuery({
    queryKey: ['admin', 'invoice', id],
    queryFn: async () => {
      const res = await api.get<AdminInvoiceData>(
        `/admin/bookings/${id}/invoice`
      );
      return res.data;
    },
    enabled: Boolean(id),
  });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Toolbar (Disembunyikan saat cetak A4) */}
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Button
          variant="outline"
          size="sm"
          render={<Link href={`/admin/booking/${id}`} />}
        >
          <ArrowLeft />
          Kembali ke Detail
        </Button>
        <Button size="sm" onClick={() => window.print()}>
          <Printer />
          Cetak / Simpan PDF (A4)
        </Button>
      </div>

      {isLoading || !invoice ? (
        <Skeleton className="h-[520px] rounded-3xl" />
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
          {/* Header Invoice */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <SportFieldLogo size="md" showTagline />
              <p className="mt-2 text-xs text-slate-500">
                GOR SportField Badminton Arena · Indonesia
              </p>
            </div>
            <div className="text-right">
              <h1 className="font-heading text-2xl font-extrabold text-[#0b63d6]">
                INVOICE
              </h1>
              <p className="font-mono text-xs font-bold text-slate-800">
                {invoice.nomor_invoice}
              </p>
              <p className="text-[11px] text-slate-500">
                Cetak: {formatTanggalIndo(invoice.tanggal_cetak)}
              </p>
            </div>
          </div>

          {/* Info Pelanggan & Booking */}
          <div className="mt-6 grid grid-cols-2 gap-6 text-xs">
            <div>
              <p className="font-bold tracking-wider uppercase text-slate-400">
                Ditagihkan Kepada
              </p>
              <p className="mt-1 font-heading text-sm font-bold text-slate-900">
                {invoice.customer.nama}
              </p>
              <p className="text-slate-600">{invoice.customer.email ?? '-'}</p>
              <p className="text-slate-600">{invoice.customer.no_hp ?? '-'}</p>
            </div>
            <div className="text-right">
              <p className="font-bold tracking-wider uppercase text-slate-400">
                Info Pesanan
              </p>
              <p className="mt-1 font-mono font-bold text-slate-900">
                {invoice.booking.kode_booking}
              </p>
              <p className="text-slate-600">
                Main: {formatTanggalIndo(invoice.booking.tanggal_main)}
              </p>
              <p className="uppercase text-slate-600">
                Status: {invoice.booking.payment_status.replaceAll('_', ' ')}
              </p>
            </div>
          </div>

          {/* Tabel Item */}
          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-bold">Deskripsi</th>
                  <th className="px-4 py-3 text-center font-bold">Qty</th>
                  <th className="px-4 py-3 text-right font-bold">Harga</th>
                  <th className="px-4 py-3 text-right font-bold">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {item.deskripsi}
                    </td>
                    <td className="px-4 py-3 text-center">{item.qty}</td>
                    <td className="px-4 py-3 text-right">
                      {formatRupiah(item.harga_satuan)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatRupiah(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Total */}
          <div className="mt-6 flex justify-end">
            <div className="w-full max-w-xs space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Total Sewa Lapangan</span>
                <span>{formatRupiah(invoice.total_sewa)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Total Produk</span>
                <span>{formatRupiah(invoice.total_produk)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-heading text-sm font-extrabold text-slate-900">
                <span>Grand Total</span>
                <span>{formatRupiah(invoice.grand_total)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Sudah Dibayar</span>
                <span className="font-bold">
                  {formatRupiah(invoice.total_dibayar)}
                </span>
              </div>
              <div className="flex justify-between rounded-xl bg-[#e7f0ff] px-3 py-2 font-heading text-sm font-extrabold text-[#0b63d6]">
                <span>Sisa Tagihan</span>
                <span>{formatRupiah(invoice.sisa_tagihan)}</span>
              </div>
            </div>
          </div>

          <p className="mt-10 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-400">
            Terima kasih telah bermain di SportField Badminton Arena.
          </p>
        </div>
      )}
    </div>
  );
}
