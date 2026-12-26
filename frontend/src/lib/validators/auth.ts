import { z } from 'zod';

export const PEKERJAAN_OPTIONS = [
  'Pelajar / Mahasiswa',
  'Karyawan Swasta',
  'Wiraswasta',
  'PNS / ASN',
  'Freelancer',
  'Lainnya',
] as const;

export const INDONESIAN_PHONE_REGEX = /^8[1-9]\d{7,10}$/;

export function sanitizeIndonesianLocalPhone(value: string): string {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('62')) {
    digits = digits.slice(2);
  }
  return digits.replace(/^0+/, '');
}

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Email atau username wajib diisi.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  nama: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(150, 'Nama maksimal 150 karakter.'),
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter.')
    .max(100, 'Username maksimal 100 karakter.')
    .regex(
      /^[a-zA-Z0-9_-]+$/,
      'Username hanya boleh huruf, angka, strip (-), dan garis bawah (_).'
    ),
  email: z
    .string()
    .trim()
    .min(1, 'Email wajib diisi.')
    .email('Format email tidak valid.'),
  no_hp: z
    .string()
    .transform(sanitizeIndonesianLocalPhone)
    .refine((value) => value.length > 0, 'Nomor WhatsApp/HP wajib diisi.')
    .refine(
      (value) => INDONESIAN_PHONE_REGEX.test(value),
      'Nomor WhatsApp/HP tidak valid. Gunakan nomor Indonesia tanpa 0 di depan, contoh 81234567890.'
    ),
  password: z
    .string()
    .min(6, 'Password minimal 6 karakter.')
    .regex(/[a-z]/, 'Password wajib mengandung huruf kecil.')
    .regex(/[A-Z]/, 'Password wajib mengandung huruf besar.')
    .regex(/[0-9]/, 'Password wajib mengandung angka.'),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email wajib diisi.')
    .email('Format email tidak valid.'),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    email: z.string().trim().email('Email tidak valid.'),
    token: z.string().min(1, 'Token reset password tidak ditemukan.'),
    password: z
      .string()
      .min(6, 'Password minimal 6 karakter.')
      .regex(/[a-z]/, 'Password wajib mengandung huruf kecil.')
      .regex(/[A-Z]/, 'Password wajib mengandung huruf besar.')
      .regex(/[0-9]/, 'Password wajib mengandung angka.'),
    password_confirmation: z
      .string()
      .min(1, 'Konfirmasi password wajib diisi.'),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: 'Konfirmasi password tidak cocok.',
    path: ['password_confirmation'],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
