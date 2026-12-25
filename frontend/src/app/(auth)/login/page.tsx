'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  User as UserIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError, api } from '@/lib/api';
import { AUTH_QUERY_KEY, getRedirectPathForRole } from '@/lib/auth-hooks';
import { type LoginFormValues, loginSchema } from '@/lib/validators/auth';
import type { User } from '@/types/api';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [needsVerify, setNeedsVerify] = useState(false);

  const isVerifiedNotice = searchParams.get('verified') === '1';
  const redirectParam = searchParams.get('redirect');

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    setNeedsVerify(false);

    try {
      const res = await api.post<User>('/auth/login', values);
      queryClient.setQueryData(AUTH_QUERY_KEY, res.data);
      await queryClient.invalidateQueries({
        queryKey: ['bookings', 'active-hold'],
      });

      toast.success(`Selamat datang kembali, ${res.data.nama}!`);

      const safeRedirect =
        redirectParam &&
        redirectParam.startsWith('/') &&
        !redirectParam.startsWith('//')
          ? redirectParam
          : null;

      router.push(
        res.data.role === 'admin'
          ? '/admin'
          : safeRedirect ?? getRedirectPathForRole(res.data.role)
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
        if (
          err.status === 403 &&
          err.message.toLowerCase().includes('belum diverifikasi')
        ) {
          setNeedsVerify(true);
        }
      } else {
        setServerError('Tidak dapat terhubung ke server. Coba lagi.');
      }
    }
  };

  return (
    <AuthShell
      title="Masuk ke Akun Anda"
      subtitle="Kelola jadwal booking, keranjang slot, dan keanggotaan Member VIP."
    >
      {isVerifiedNotice && (
        <div className="sf-animate-pop mb-4 flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Email Anda sudah terverifikasi! Silakan masuk sekarang.</span>
        </div>
      )}

      {serverError && (
        <div className="sf-animate-shake mb-4 space-y-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span className="font-medium leading-relaxed">{serverError}</span>
          </div>
          {needsVerify && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              className="border-red-300 bg-white text-red-700 hover:bg-red-100"
              onClick={() => {
                const idVal = getValues('identifier');
                const emailParam = idVal.includes('@')
                  ? `?email=${encodeURIComponent(idVal)}`
                  : '';
                router.push(`/verifikasi-email${emailParam}`);
              }}
            >
              Kirim Ulang Link Verifikasi
            </Button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="identifier" className="text-xs font-semibold text-slate-700">
            Email atau Username
          </Label>
          <div className="relative">
            <UserIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="identifier"
              placeholder="nama@email.com atau username"
              autoComplete="username"
              className="h-11 rounded-xl pl-10 transition-all focus-visible:ring-[#0b63d6]/30"
              aria-invalid={Boolean(errors.identifier)}
              {...register('identifier')}
            />
          </div>
          {errors.identifier && (
            <p className="text-xs font-medium text-red-600">
              {errors.identifier.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-xs font-semibold text-slate-700">
              Password
            </Label>
            <Link
              href="/lupa-password"
              className="text-xs font-semibold text-[#0b63d6] transition-colors hover:text-[#094ea8] hover:underline"
            >
              Lupa password?
            </Link>
          </div>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Masukkan password Anda"
              autoComplete="current-password"
              className="h-11 rounded-xl pr-10 pl-10 transition-all focus-visible:ring-[#0b63d6]/30"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 active:scale-90"
              aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs font-medium text-red-600">
              {errors.password.message}
            </p>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          loading={isSubmitting}
          loadingText="Memproses Login..."
          className="mt-2 w-full"
        >
          Masuk Sekarang
          <ArrowRight className="group-hover/button:translate-x-1" />
        </Button>
      </form>

      <div className="mt-6 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-center">
        <p className="text-xs text-slate-600">
          Belum punya akun SportField?
        </p>
        <Button
          variant="outline"
          size="sm"
          render={<Link href="/register" />}
          className="mt-2.5 w-full border-[#0b63d6]/30 text-[#0b63d6] hover:bg-[#e7f0ff]"
        >
          Daftar Akun Baru
          <ArrowRight className="group-hover/button:translate-x-1" />
        </Button>
      </div>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-[#f6f8fb] text-sm text-slate-500">
          Memuat halaman login...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
