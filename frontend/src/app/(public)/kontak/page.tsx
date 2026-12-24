'use client';

import Link from 'next/link';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useForm, useWatch } from 'react-hook-form';
import { cn } from 'cn';
import {
  Lock,
  LogIn,
  MessageSquarePlus,
  Send,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';
import { PublicShell } from '@/components/layout/PublicShell';
import {
  MotionReveal,
  MotionStaggerGrid,
  MotionStaggerItem,
} from '@/components/motion/MotionPrimitives';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ApiError, api } from '@/lib/api';
import { useCurrentUser } from '@/lib/auth-hooks';
import { type SaranFormValues, saranSchema } from '@/lib/validators/public';
import type { Faq, Testimoni } from '@/types/api';

const TOPIK_OPTIONS = [
  { value: 'fasilitas', label: 'Fasilitas Lapangan' },
  { value: 'pelayanan', label: 'Pelayanan Staff' },
  { value: 'booking', label: 'Sistem Booking & Aplikasi' },
  { value: 'harga', label: 'Harga & Paket Member' },
  { value: 'lainnya', label: 'Lainnya' },
] as const;

export default function KontakPage() {
  const queryClient = useQueryClient();
  const { data: user, isLoading: authLoading } = useCurrentUser();

  const { data: testimonis = [] } = useQuery({
    queryKey: ['public', 'testimoni'],
    queryFn: async () => {
      const res = await api.get<Testimoni[]>('/testimoni?limit=9');
      return res.data;
    },
  });

  const { data: faqs = [] } = useQuery({
    queryKey: ['public', 'faq'],
    queryFn: async () => {
      const res = await api.get<Faq[]>('/faq');
      return res.data;
    },
  });

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<SaranFormValues>({
    resolver: zodResolver(saranSchema),
    defaultValues: {
      kategori: 'fasilitas',
      rating: 5,
      pesan: '',
      is_anonim: false,
    },
  });

  const selectedRating = useWatch({ control, name: 'rating' });

  const submitSaran = useMutation({
    mutationFn: (payload: SaranFormValues) => api.post('/saran', payload),
    onSuccess: () => {
      toast.success('Terima kasih! Saran & testimoni Anda telah tersimpan.');
      reset({ kategori: 'fasilitas', rating: 5, pesan: '', is_anonim: false });
      queryClient.invalidateQueries({ queryKey: ['public', 'testimoni'] });
      queryClient.invalidateQueries({ queryKey: ['public', 'home'] });
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal mengirim saran.'
      );
    },
  });

  return (
    <PublicShell>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-r from-[#0b63d6] to-[#094ea8] py-14 text-white">
        <div className="sf-court-grid pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Badge className="mb-3 bg-white/15 text-[#facc15] ring-1 ring-white/20">
            Suara Komunitas
          </Badge>
          <h1 className="font-heading text-3xl font-extrabold sm:text-4xl">
            Kontak, Saran & Testimoni
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-blue-100/90">
            Masukan Anda membantu kami meningkatkan kualitas lapangan, jadwal,
            dan pengalaman bermain di SportField.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-14 px-4 py-12 sm:px-6 lg:px-8">
        {/* Form Saran + FAQ */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <MotionReveal className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-5 flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#e7f0ff] text-[#0b63d6]">
                  <MessageSquarePlus className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-heading text-xl font-bold text-slate-900">
                    Kirim Saran & Penilaian
                  </h2>
                  <p className="text-xs text-slate-500">
                    Penilaian Anda dapat tampil di halaman testimoni.
                  </p>
                </div>
              </div>

              {!authLoading && !user ? (
                <div className="sf-animate-fade-up rounded-2xl border border-dashed border-[#0b63d6]/30 bg-[#e7f0ff]/45 p-6 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#0b63d6] shadow-xs">
                    <Lock className="h-5 w-5" />
                  </div>
                  <h3 className="font-heading text-base font-bold text-slate-900">
                    Login Diperlukan untuk Mengirim Saran
                  </h3>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-600">
                    Untuk menjaga kualitas ulasan pemain SportField, silakan
                    masuk ke akun Anda terlebih dahulu.
                  </p>
                  <Button
                    className="mt-5"
                    render={<Link href="/login?redirect=/kontak" />}
                  >
                    <LogIn />
                    Masuk Sekarang
                  </Button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit((v) => submitSaran.mutate(v))}
                  className="space-y-4"
                >
                  {/* Rating Bintang Interaktif */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700">
                      Rating Pengalaman Anda
                    </Label>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = star <= selectedRating;
                        return (
                          <motion.button
                            key={star}
                            type="button"
                            whileHover={{ scale: 1.2, rotate: -6 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() =>
                              setValue('rating', star, { shouldValidate: true })
                            }
                            aria-label={`Beri rating ${star} bintang`}
                            className="cursor-pointer rounded-xl p-1.5 transition-colors hover:bg-amber-50"
                          >
                            <Star
                              className={cn(
                                'h-7 w-7 transition-colors',
                                active
                                  ? 'fill-[#facc15] text-[#d97706]'
                                  : 'text-slate-300'
                              )}
                            />
                          </motion.button>
                        );
                      })}
                      <span className="ml-2 text-xs font-semibold text-slate-600">
                        ({selectedRating}/5 Bintang)
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="kategori"
                      className="text-xs font-semibold text-slate-700"
                    >
                      Topik Masukan
                    </Label>
                    <select
                      id="kategori"
                      className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-slate-900 focus:border-[#0b63d6] focus:ring-3 focus:ring-[#0b63d6]/20 focus:outline-none"
                      {...register('kategori')}
                    >
                      {TOPIK_OPTIONS.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="pesan"
                      className="text-xs font-semibold text-slate-700"
                    >
                      Pesan / Ulasan
                    </Label>
                    <Textarea
                      id="pesan"
                      rows={4}
                      placeholder="Ceritakan pengalaman bermain Anda di SportField..."
                      className="rounded-xl"
                      {...register('pesan')}
                    />
                    {errors.pesan && (
                      <p className="text-xs text-red-600">
                        {errors.pesan.message}
                      </p>
                    )}
                  </div>

                  <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-slate-300 text-[#0b63d6]"
                      {...register('is_anonim')}
                    />
                    <span>
                      Tampilkan sebagai <strong>Pengguna (Anonim)</strong> di
                      daftar testimoni publik
                    </span>
                  </label>

                  <Button
                    type="submit"
                    size="lg"
                    loading={submitSaran.isPending}
                    loadingText="Mengirim Saran..."
                    className="w-full"
                  >
                    <Send />
                    Kirim Saran & Penilaian
                  </Button>
                </form>
              )}
            </div>
          </MotionReveal>

          {/* FAQ Section */}
          <MotionReveal delay={0.1} className="lg:col-span-6">
            <div className="h-full rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
              <Badge className="mb-2 bg-[#e7f0ff] text-[#094ea8]">
                Bantuan Cepat
              </Badge>
              <h2 className="font-heading text-xl font-bold text-slate-900">
                Pertanyaan yang Sering Diajukan
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Temukan jawaban aturan booking, DP, reschedule, dan refund.
              </p>

              <Accordion className="mt-5 divide-y divide-slate-100">
                {faqs.map((faq) => (
                  <AccordionItem key={faq.id} value={`kontak-faq-${faq.id}`}>
                    <AccordionTrigger className="cursor-pointer py-3.5 font-heading text-sm font-bold text-slate-900 hover:text-[#0b63d6] hover:no-underline">
                      {faq.pertanyaan}
                    </AccordionTrigger>
                    <AccordionContent className="text-xs leading-relaxed text-slate-600">
                      {faq.jawaban}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </MotionReveal>
        </div>

        {/* Daftar Testimoni */}
        <div>
          <MotionReveal>
            <h2 className="font-heading text-2xl font-extrabold text-slate-900">
              Ulasan Terbaru Pelanggan
            </h2>
          </MotionReveal>

          <MotionStaggerGrid className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {testimonis.map((t) => (
              <MotionStaggerItem key={t.id}>
                <div className="sf-card-interactive h-full rounded-2xl border border-slate-200/80 bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-heading text-sm font-bold text-slate-900">
                        {t.nama}
                      </p>
                      <Badge variant="secondary" className="mt-1 text-[10px]">
                        {t.peran}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-0.5 text-[#facc15]">
                      {Array.from({ length: t.rating }).map((_, idx) => (
                        <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-slate-600">
                    &ldquo;{t.pesan}&rdquo;
                  </p>
                </div>
              </MotionStaggerItem>
            ))}
          </MotionStaggerGrid>
        </div>
      </div>
    </PublicShell>
  );
}
