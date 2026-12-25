'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError, api } from '@/lib/api';
import {
  type ResetPasswordFormValues,
  resetPasswordSchema,
} from '@/lib/validators/auth';

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const email = searchParams.get('email') ?? '';

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      email,
      token,
      password: '',
      password_confirmation: '',
    },
  });

  useEffect(() => {
    setValue('email', email);
    setValue('token', token);
  }, [email, token, setValue]);

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setServerError(null);
    try {
      await api.post('/auth/reset-password', values);
      toast.success('Password berhasil diperbarui! Silakan login kembali.');
      router.push('/login');
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : 'Gagal memperbarui password.'
      );
    }
  };

  if (!token || !email) {
    return (
      <AuthShell
        title="Tautan Tidak Valid"
        subtitle="Token reset password tidak ditemukan atau tautan tidak lengkap."
      >
        <div className="sf-animate-shake space-y-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          <p className="font-medium">
            Silakan ajukan ulang permintaan reset password agar mendapatkan
            tautan terbaru yang valid selama 10 menit.
          </p>
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/lupa-password" />}
            className="w-full"
          >
            Ajukan Ulang Lupa Password
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Buat Password Baru"
      subtitle="Atur password baru yang kuat untuk mengamankan akun SportField Anda."
      badgeText="Reset Password"
    >
      {serverError && (
        <div className="sf-animate-shake mb-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <input type="hidden" {...register('email')} />
        <input type="hidden" {...register('token')} />

        <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
          Reset akun: <strong className="text-slate-900">{email}</strong>
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="password"
            className="text-xs font-semibold text-slate-700"
          >
            Password Baru
          </Label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Min. 6 karakter, huruf besar/kecil & angka"
              className="h-11 rounded-xl pr-10 pl-10"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-red-600">{errors.password.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="password_confirmation"
            className="text-xs font-semibold text-slate-700"
          >
            Konfirmasi Password Baru
          </Label>
          <Input
            id="password_confirmation"
            type={showPassword ? 'text' : 'password'}
            placeholder="Ulangi password baru"
            className="h-11 rounded-xl"
            aria-invalid={Boolean(errors.password_confirmation)}
            {...register('password_confirmation')}
          />
          {errors.password_confirmation && (
            <p className="text-xs text-red-600">
              {errors.password_confirmation.message}
            </p>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          loading={isSubmitting}
          loadingText="Menyimpan Password..."
          className="w-full"
        >
          Simpan Password Baru
          <ArrowRight className="group-hover/button:translate-x-1" />
        </Button>
      </form>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-[#f6f8fb] text-sm text-slate-500">
          Memuat halaman reset password...
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
