import { z } from 'zod';

export const updateProfileSchema = z
  .object({
    nama: z
      .string()
      .trim()
      .min(2, 'Nama minimal 2 karakter.')
      .max(150, 'Nama maksimal 150 karakter.'),
    username: z
      .string()
      .trim()
      .min(3, 'Username minimal 3 karakter.')
      .max(100)
      .regex(
        /^[a-zA-Z0-9_-]+$/,
        'Username hanya boleh huruf, angka, strip (-), dan garis bawah (_).'
      ),
    no_hp: z
      .string()
      .trim()
      .min(8, 'No. HP minimal 8 digit.')
      .max(25),
    pekerjaan: z.string().optional(),
    pekerjaan_lain: z.string().optional(),
  })
  .refine(
    (d) =>
      d.pekerjaan !== 'Lainnya' ||
      (d.pekerjaan_lain && d.pekerjaan_lain.trim().length > 0),
    {
      message: 'Sebutkan pekerjaan Anda.',
      path: ['pekerjaan_lain'],
    }
  );

export type UpdateProfileFormValues = z.infer<typeof updateProfileSchema>;

export const BANK_EWALLET_OPTIONS = [
  'BCA',
  'BRI',
  'Mandiri',
  'BNI',
  'GoPay',
  'OVO',
  'DANA',
  'ShopeePay',
] as const;

export const cancelRefundSchema = z.object({
  bank_ewallet: z.enum(BANK_EWALLET_OPTIONS, {
    error: 'Pilih bank atau e-wallet tujuan refund.',
  }),
  nomor_rekening: z
    .string()
    .trim()
    .min(5, 'Nomor rekening / e-wallet minimal 5 digit.')
    .max(40),
  atas_nama: z
    .string()
    .trim()
    .min(2, 'Nama pemilik rekening minimal 2 karakter.')
    .max(120),
});

export type CancelRefundFormValues = z.infer<typeof cancelRefundSchema>;
