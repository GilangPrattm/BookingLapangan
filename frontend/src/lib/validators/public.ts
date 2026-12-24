import { z } from 'zod';

export const saranSchema = z.object({
  kategori: z.enum(['fasilitas', 'pelayanan', 'booking', 'harga', 'lainnya'], {
    error: 'Topik saran wajib dipilih.',
  }),
  rating: z
    .number()
    .int()
    .min(1, 'Rating minimal 1 bintang.')
    .max(5, 'Rating maksimal 5 bintang.'),
  pesan: z
    .string()
    .trim()
    .min(5, 'Pesan minimal 5 karakter.')
    .max(2000, 'Pesan maksimal 2000 karakter.'),
  is_anonim: z.boolean(),
});

export type SaranFormValues = z.infer<typeof saranSchema>;
