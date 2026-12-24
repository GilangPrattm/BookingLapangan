'use client';

import Link from 'next/link';
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { AlertCircle, ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError, api } from '@/lib/api';
import {
  type ForgotPasswordFormValues,
  forgotPasswordSchema,
} from '@/lib/validators/auth';

export default function ForgotPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setServerError(null);
    try {
      await api.post('/auth/forgot-password', values);
      setSentTo(values.email);
      toast.success('Link reset password berhasil dikirim!');
    } catch (err) {
      setServerError(
        err instanceof ApiError
          ? err.message
          : 'Gagal mengirim link reset password.'
      );
    }
  };

  return (
    <AuthShell
      title="Lupa Password"
      subtitle="Masukkan email terdaftar untuk menerima tautan reset password (berlaku 10 menit)."
      badgeText="Pemulihan Akun"
    >
      {sentTo ? (
        <div className="sf-animate-pop space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-heading text-base font-bold text-slate-900">
              Tautan Terkirim!
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Kami telah mengirimkan link reset password ke{' '}
              <strong className="text-slate-900">{sentTo}</strong>. Tautan
              berlaku selama 10 menit.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/login" />}
            className="w-full"
          >
            Kembali ke Halaman Login
          </Button>
        </div>
      ) : (
        <>
          {serverError && (
            <div className="sf-animate-shake mb-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{serverError}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            <div className="space-y-1.5">
              <Label
                htmlFor="email"
                className="text-xs font-semibold text-slate-700"
              >
                Email Terdaftar
              </Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="email"
                  type="email"
                  placeholder="nama@email.com"
                  className="h-11 rounded-xl pl-10"
                  aria-invalid={Boolean(errors.email)}
                  {...register('email')}
                />
              </div>
              {errors.email && (
                <p className="text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              loading={isSubmitting}
              loadingText="Mengirim Tautan..."
              className="w-full"
            >
              Kirim Link Reset Password
              <ArrowRight className="group-hover/button:translate-x-1" />
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            Ingat password Anda?{' '}
            <Link
              href="/login"
              className="font-bold text-[#0b63d6] hover:text-[#094ea8] hover:underline"
            >
              Kembali ke Login
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
