'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { cn } from 'cn';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError, api } from '@/lib/api';
import {
  AUTH_QUERY_KEY,
  getRedirectPathForRole,
} from '@/lib/auth-hooks';
import { markAuthActivity } from '@/lib/idle-session';
import {
  type RegisterFormValues,
  registerSchema,
  sanitizeIndonesianLocalPhone,
} from '@/lib/validators/auth';
import type { User } from '@/types/api';

export default function RegisterPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken'
  >('idle');
  const [emailStatus, setEmailStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken'
  >('idle');

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      nama: '',
      username: '',
      email: '',
      no_hp: '',
      password: '',
    },
  });

  const watchedUsername = useWatch({ control, name: 'username' });
  const watchedEmail = useWatch({ control, name: 'email' });
  const watchedPassword = useWatch({ control, name: 'password' }) ?? '';

  // Cek keunikan username (debounced)
  useEffect(() => {
    const val = (watchedUsername ?? '').trim();
    if (val.length < 3 || !/^[a-zA-Z0-9_-]+$/.test(val)) {
      setUsernameStatus('idle');
      return;
    }

    setUsernameStatus('checking');
    const timer = setTimeout(async () => {
      try {
        const res = await api.get<{ username_available?: boolean }>(
          `/auth/check-availability?username=${encodeURIComponent(val)}`
        );
        setUsernameStatus(res.data.username_available ? 'available' : 'taken');
      } catch {
        setUsernameStatus('idle');
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [watchedUsername]);

  // Cek keunikan email (debounced)
  useEffect(() => {
    const val = (watchedEmail ?? '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      setEmailStatus('idle');
      return;
    }

    setEmailStatus('checking');
    const timer = setTimeout(async () => {
      try {
        const res = await api.get<{ email_available?: boolean }>(
          `/auth/check-availability?email=${encodeURIComponent(val)}`
        );
        setEmailStatus(res.data.email_available ? 'available' : 'taken');
      } catch {
        setEmailStatus('idle');
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [watchedEmail]);

  const strengthChecks = [
    watchedPassword.length >= 6,
    /[a-z]/.test(watchedPassword),
    /[A-Z]/.test(watchedPassword),
    /[0-9]/.test(watchedPassword),
  ];
  const strengthScore = strengthChecks.filter(Boolean).length;

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);

    if (usernameStatus === 'taken') {
      setError('username', {
        type: 'manual',
        message: 'Username sudah digunakan. Silakan pilih username lain.',
      });
      return;
    }

    if (emailStatus === 'taken') {
      setError('email', {
        type: 'manual',
        message: 'Email sudah terdaftar. Gunakan email lain atau login.',
      });
      return;
    }

    try {
      const res = await api.post<User>('/auth/register', values);
      markAuthActivity();
      queryClient.setQueryData(AUTH_QUERY_KEY, res.data);
      await queryClient.invalidateQueries({
        queryKey: ['bookings', 'active-hold'],
      });

      toast.success(`Akun berhasil dibuat. Selamat datang, ${res.data.nama}!`);
      router.push(getRedirectPathForRole(res.data.role));
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
        if (err.errors) {
          (Object.keys(err.errors) as Array<keyof RegisterFormValues>).forEach(
            (field) => {
              const msg = err.errors?.[field]?.[0];
              if (msg) {
                setError(field, { type: 'server', message: msg });
              }
            }
          );
        }
      } else {
        setServerError('Gagal mendaftarkan akun. Silakan coba lagi.');
      }
    }
  };

  return (
    <AuthShell
      title="Buat Akun Baru"
      subtitle="Cukup isi nama, username, email, nomor HP, dan password. Akun langsung aktif."
      badgeText="Daftar Cepat 1 Menit"
    >
      {serverError && (
        <div className="sf-animate-shake mb-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 lg:mb-2.5 lg:py-2.5">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{serverError}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4 lg:space-y-2.5"
        noValidate
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-3 lg:gap-2.5">
          <div className="space-y-1">
            <Label
              htmlFor="nama"
              className="text-xs font-semibold text-slate-700"
            >
              Nama Lengkap
            </Label>
            <Input
              id="nama"
              placeholder="Budi Santoso"
              className="h-10.5 rounded-xl lg:h-10"
              aria-invalid={Boolean(errors.nama)}
              {...register('nama')}
            />
            {errors.nama && (
              <p className="text-xs text-red-600">{errors.nama.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label
              htmlFor="username"
              className="text-xs font-semibold text-slate-700"
            >
              Username
            </Label>
            <div className="relative">
              <Input
                id="username"
                placeholder="budisantoso"
                className="h-10.5 rounded-xl pr-8 lg:h-10"
                aria-invalid={
                  Boolean(errors.username) || usernameStatus === 'taken'
                }
                {...register('username')}
              />
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2">
                {usernameStatus === 'checking' && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
                )}
                {usernameStatus === 'available' && (
                  <CheckCircle2 className="sf-animate-pop h-4 w-4 text-emerald-600" />
                )}
                {usernameStatus === 'taken' && (
                  <XCircle className="sf-animate-pop h-4 w-4 text-red-600" />
                )}
              </span>
            </div>
            {usernameStatus === 'taken' ? (
              <p className="text-xs text-red-600">
                Username sudah digunakan pengguna lain.
              </p>
            ) : errors.username ? (
              <p className="text-xs text-red-600">{errors.username.message}</p>
            ) : usernameStatus === 'available' ? (
              <p className="text-xs text-emerald-600">
                Username tersedia dan siap digunakan.
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-1">
          <Label
            htmlFor="email"
            className="text-xs font-semibold text-slate-700"
          >
            Email (Semua domain valid)
          </Label>
          <div className="relative">
            <Input
              id="email"
              type="email"
              placeholder="budi@gmail.com"
              className="h-10.5 rounded-xl pr-8 lg:h-10"
              aria-invalid={Boolean(errors.email) || emailStatus === 'taken'}
              {...register('email')}
            />
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2">
              {emailStatus === 'checking' && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
              )}
              {emailStatus === 'available' && (
                <CheckCircle2 className="sf-animate-pop h-4 w-4 text-emerald-600" />
              )}
              {emailStatus === 'taken' && (
                <XCircle className="sf-animate-pop h-4 w-4 text-red-600" />
              )}
            </span>
          </div>
          {emailStatus === 'taken' ? (
            <p className="text-xs text-red-600">Email sudah terdaftar.</p>
          ) : (
            errors.email && (
              <p className="text-xs text-red-600">{errors.email.message}</p>
            )
          )}
        </div>

        <div className="space-y-1">
          <Label
            htmlFor="no_hp"
            className="text-xs font-semibold text-slate-700"
          >
            No. WhatsApp / HP
          </Label>
          <Controller
            control={control}
            name="no_hp"
            render={({ field }) => (
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex w-12 items-center justify-center rounded-l-xl border-r border-slate-200 bg-slate-50 text-sm font-semibold text-slate-600">
                  +62
                </span>
                <Input
                  id="no_hp"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="81234567890"
                  maxLength={12}
                  className="h-10.5 rounded-xl pl-14 lg:h-10"
                  aria-invalid={Boolean(errors.no_hp)}
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  value={field.value}
                  onChange={(event) =>
                    field.onChange(
                      sanitizeIndonesianLocalPhone(event.target.value)
                    )
                  }
                />
              </div>
            )}
          />
          {errors.no_hp && (
            <p className="text-xs text-red-600">{errors.no_hp.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="password"
            className="text-xs font-semibold text-slate-700"
          >
            Password
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Min. 6 karakter, huruf besar/kecil & angka"
              className="h-10.5 rounded-xl pr-10 lg:h-10"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Toggle lihat password"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5 pt-1">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-300',
                  strengthScore >= step
                    ? strengthScore === 4
                      ? 'bg-emerald-500'
                      : strengthScore >= 2
                        ? 'bg-[#0b63d6]'
                        : 'bg-amber-500'
                    : 'bg-slate-200'
                )}
              />
            ))}
          </div>
          {errors.password && (
            <p className="text-xs text-red-600">{errors.password.message}</p>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          loading={isSubmitting}
          loadingText="Membuat Akun..."
          className="mt-2 h-11 w-full lg:mt-1 lg:h-10"
        >
          Daftar &amp; Masuk Otomatis
          <ArrowRight className="group-hover/button:translate-x-1" />
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-slate-500 lg:mt-3">
        Sudah punya akun?{' '}
        <Link
          href="/login"
          className="font-bold text-[#0b63d6] hover:text-[#094ea8] hover:underline"
        >
          Masuk di sini
        </Link>
      </p>
    </AuthShell>
  );
}
