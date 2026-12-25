'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mail,
  MailCheck,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError, api } from '@/lib/api';
import {
  type ResendVerificationFormValues,
  resendVerificationSchema,
} from '@/lib/validators/auth';

type VerifyState = 'idle' | 'verifying' | 'success' | 'error';

function VerifikasiEmailContent() {
  const searchParams = useSearchParams();
  const tokenParam = searchParams.get('token') ?? '';
  const emailParam = searchParams.get('email') ?? '';
  const hasTokenPair = Boolean(tokenParam && emailParam);

  const [verifyState, setVerifyState] = useState<VerifyState>(
    hasTokenPair ? 'verifying' : 'idle'
  );
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [resendError, setResendError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState<number>(
    searchParams.get('sent') === '1' ? 60 : 0
  );

  // Deduplikasi request di React StrictMode agar link tidak diverifikasi dua kali sekaligus
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<{ ok: true; message: string } | { ok: false; message: string }>;
  } | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResendVerificationFormValues>({
    resolver: zodResolver(resendVerificationSchema),
    defaultValues: {
      email: emailParam,
    },
  });

  const watchedEmail = watch('email');

  useEffect(() => {
    if (emailParam) {
      setValue('email', emailParam);
    }
  }, [emailParam, setValue]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!tokenParam || !emailParam) return;

    const attemptKey = `${emailParam}::${tokenParam}`;
    let isMounted = true;

    if (!inFlightRef.current || inFlightRef.current.key !== attemptKey) {
      const promise = api
        .post('/auth/verify-email', {
          email: emailParam,
          token: tokenParam,
        })
        .then((res) => ({
          ok: true as const,
          message:
            res.message ||
            'Email berhasil diverifikasi! Akun Anda kini aktif dan siap digunakan untuk login.',
        }))
        .catch((err) => ({
          ok: false as const,
          message:
            err instanceof ApiError
              ? err.message
              : 'Link verifikasi tidak valid atau sudah kedaluwarsa.',
        }));

      inFlightRef.current = { key: attemptKey, promise };
    }

    inFlightRef.current.promise.then((result) => {
      if (!isMounted) return;
      setStatusMessage(result.message);
      if (result.ok) {
        setVerifyState('success');
        toast.success('Email berhasil diverifikasi!');
      } else {
        setVerifyState('error');
      }
    });

    return () => {
      isMounted = false;
    };
  }, [emailParam, tokenParam]);

  const onResend = async (values: ResendVerificationFormValues) => {
    setResendError(null);
    try {
      const res = await api.post('/auth/resend-verification', {
        email: values.email,
      });
      toast.success(
        res.message || 'Link verifikasi baru telah dikirim ke email Anda.'
      );
      setCooldown(60);
    } catch (err) {
      setResendError(
        err instanceof ApiError
          ? err.message
          : 'Gagal mengirim ulang link verifikasi.'
      );
    }
  };

  if (hasTokenPair && verifyState === 'verifying') {
    return (
      <AuthShell
        title="Memverifikasi Email..."
        subtitle="Mohon tunggu sebentar, kami sedang mengaktifkan akun SportField Anda."
        badgeText="Verifikasi Otomatis"
      >
        <div className="flex flex-col items-center justify-center space-y-4 rounded-2xl border border-blue-100 bg-blue-50/70 px-6 py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-blue-100">
            <Loader2 className="h-7 w-7 animate-spin text-[#0b63d6]" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-900">
              Sedang Memvalidasi Tautan
            </p>
            <p className="text-xs text-slate-600">{emailParam}</p>
          </div>
        </div>
      </AuthShell>
    );
  }

  if (hasTokenPair && verifyState === 'success') {
    return (
      <AuthShell
        title="Email Terverifikasi!"
        subtitle="Akun SportField Anda sudah aktif secara otomatis dan siap digunakan."
        badgeText="Akun Aktif"
      >
        <div className="sf-animate-pop space-y-5 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-emerald-600 shadow-sm ring-1 ring-emerald-200">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-extrabold text-emerald-950">
              Verifikasi Berhasil
            </h2>
            <p className="text-xs leading-relaxed text-emerald-800">
              {statusMessage}
            </p>
          </div>
          <Button
            size="lg"
            render={<Link href="/login?verified=1" />}
            className="w-full"
          >
            Masuk ke Akun Sekarang
            <ArrowRight className="group-hover/button:translate-x-1" />
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={
        verifyState === 'error'
          ? 'Link Verifikasi Bermasalah'
          : 'Cek Email Anda'
      }
      subtitle={
        verifyState === 'error'
          ? 'Tautan tidak valid atau masa berlakunya (60 menit) sudah habis.'
          : 'Klik link verifikasi di email Anda agar akun otomatis aktif.'
      }
      badgeText="Verifikasi Link Email"
    >
      {verifyState === 'error' ? (
        <div className="sf-animate-shake mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-xs font-medium text-red-700">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span className="leading-relaxed">{statusMessage}</span>
        </div>
      ) : (
        <div className="mb-5 rounded-2xl border border-blue-100 bg-blue-50/75 p-4 text-xs text-slate-700">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0b63d6] shadow-sm ring-1 ring-blue-100">
              <MailCheck className="h-5 w-5" />
            </div>
            <div className="space-y-1.5 leading-relaxed">
              <p className="font-bold text-slate-900">
                Link Verifikasi Sudah Dikirim
              </p>
              <p>
                Kami telah mengirim tautan aktivasi ke{' '}
                <strong className="text-[#0b63d6]">
                  {watchedEmail || 'email pendaftar Anda'}
                </strong>
                . Buka inbox atau folder Spam, lalu klik tombol{' '}
                <strong>Verifikasi Email Sekarang</strong> (berlaku 60 menit).
              </p>
            </div>
          </div>
        </div>
      )}

      {resendError && (
        <div className="sf-animate-shake mb-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{resendError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onResend)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label
            htmlFor="email"
            className="text-xs font-semibold text-slate-700"
          >
            Email Pendaftar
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
          variant={verifyState === 'error' ? 'default' : 'outline'}
          loading={isSubmitting}
          loadingText="Mengirim Link..."
          disabled={cooldown > 0}
          className="w-full"
        >
          <RefreshCw className="h-4 w-4" />
          {cooldown > 0
            ? `Kirim Ulang Link (${cooldown}d)`
            : 'Kirim Ulang Link Verifikasi'}
        </Button>
      </form>

      <div className="mt-5 flex items-center justify-between text-xs text-slate-500">
        <Link href="/register" className="font-semibold hover:text-slate-900">
          &larr; Daftar Ulang
        </Link>
        <Link
          href="/login"
          className="font-bold text-[#0b63d6] hover:text-[#094ea8] hover:underline"
        >
          Sudah klik link? Masuk
        </Link>
      </div>
    </AuthShell>
  );
}

export default function VerifikasiEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-[#f6f8fb] text-sm text-slate-500">
          Memuat verifikasi email...
        </div>
      }
    >
      <VerifikasiEmailContent />
    </Suspense>
  );
}
