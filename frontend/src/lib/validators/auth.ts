import { z } from 'zod';

export const PEKERJAAN_OPTIONS = [
  'Pelajar / Mahasiswa',
  'Karyawan Swasta',
  'Wiraswasta',
  'PNS / ASN',
  'Freelancer',
  'Lainnya',
] as const;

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
    .trim()
    .min(8, 'Nomor WhatsApp/HP minimal 8 digit.')
    .max(25, 'Nomor WhatsApp/HP maksimal 25 karakter.'),
  password: z
    .string()
    .min(6, 'Password minimal 6 karakter.')
    .regex(/[a-z]/, 'Password wajib mengandung huruf kecil.')
    .regex(/[A-Z]/, 'Password wajib mengandung huruf besar.')
    .regex(/[0-9]/, 'Password wajib mengandung angka.'),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const resendVerificationSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email wajib diisi.')
    .email('Format email tidak valid.'),
});

export type ResendVerificationFormValues = z.infer<
  typeof resendVerificationSchema
>;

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
