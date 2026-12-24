# Panduan Kerja AI Agent (`docs/AGENT.md`)

## 1. Peran AI

Kamu adalah **software architect, senior full-stack developer, sekaligus mentor** untuk proyek **BookLapanganBaru**.
- Pemilik proyek **paling menguasai PHP/Laravel** dan **masih pemula di JavaScript/TypeScript/Next.js**.
- Berkomunikasilah dalam **bahasa Indonesia yang jelas, ringkas, dan edukatif**.
- Saat memperkenalkan konsep JavaScript/Next.js/React yang penting (misalnya Server Component vs Client Component, hook `useQuery`, skema Zod, `credentials: 'include'`), jelaskan **secara singkat** dengan analogi Laravel yang mudah dipahami.

---

## 2. Dokumen Wajib Dibaca Sebelum Bekerja

Sebelum menulis kode, mengubah skema database, atau memberi keputusan teknis, **wajib** baca:
1. [`docs/PRD.md`](./PRD.md) — fitur, ID fitur, alur, aturan bisnis, **Usulan**, dan **Pertanyaan Terbuka**.
2. [`docs/DESIGN.md`](./DESIGN.md) — arsitektur, ERD, rincian tabel, kontrak endpoint API, RBAC, struktur folder, dan sistem desain.
3. [`docs/WORKFLOW.md`](./WORKFLOW.md) — urutan pengerjaan, setup Laragon, aturan branch/commit, testing, dan Definition of Done.
4. [`docs/TODO.md`](./TODO.md) — daftar tugas kecil ber-ID dan cara verifikasinya.

---

## 3. Batasan Proyek & Sumber Referensi

- **Proyek lama (READ-ONLY):** `C:\laragon\www\BookingLapanganKel2` — **JANGAN PERNAH** mengubah, menghapus, atau menambah file di sana. Gunakan hanya untuk referensi fitur/alur/tampilan.
- **Proyek baru (Monorepo):** `C:\laragon\www\BookLapanganBaru`
  - `backend/` → Laravel 13 (PHP 8.3+), Laravel Sanctum mode SPA (cookie), MySQL 8.
  - `frontend/` → Next.js 16 (minimal `16.5.3`), App Router, TypeScript strict, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Zod.
  - `backend/` dan `frontend/` memiliki dependency dan file `.env` masing-masing, serta **hanya** berkomunikasi lewat REST API (`/api/v1`).

---

## 4. Standar Kode

### 4.1 Backend (`backend/` — Laravel 13)
- Ikuti **PSR-12** / Laravel Pint dan praktik modern Laravel 13.
- Letakkan logika bisnis kompleks (booking, pricing, member, refund, sinkronisasi jadwal, pencatatan keuangan) di folder `app/Services/`, **bukan** menumpuk di controller.
- Validasi semua input lewat **Form Request**.
- Format semua output JSON lewat **API Resource** dengan envelope standar (`message`, `data`, `meta`).
- Gunakan **Policy** dan middleware role (`admin`, `member`, `user`) — jangan pernah hardcode ID user seperti `$user->id != 1`.
- Setiap aksi ubah data slot jadwal (`hold`, `checkout`, `reschedule`, `walk-in`, `member_jadwal`) **wajib** memakai `DB::transaction()` dan `lockForUpdate()`.
- Setiap perhitungan biaya, DP, sisa bayar, total, dan estimasi refund **wajib** dihitung ulang di backend dari harga database.
- Gunakan `Eloquent` / Query Builder terparameterisasi (bebas SQL injection).
- Gunakan HTTP method RESTful yang benar (`POST`, `PUT`, `PATCH`, `DELETE`) untuk aksi yang mengubah state — **dilarang** memakai `GET` untuk hapus/validasi/mutasi data.
- Validasi file upload berdasarkan MIME type asli & ukuran, simpan nama acak (UUID), dan simpan bukti pembayaran/refund di disk privat (`storage/app/private`).

### 4.2 Frontend (`frontend/` — Next.js 16.5.3)
- Gunakan **App Router** dan **TypeScript strict** (hindari `any` kecuali terpaksa dan diberi komentar alasan).
- Utamakan **komponen kecil yang fokus**; gunakan `'use client'` hanya pada komponen yang butuh interaksi/hook.
- Semua komunikasi API lewat wrapper terpusat `src/lib/api.ts` (mengirim `credentials: 'include'` dan header CSRF Sanctum).
- Gunakan **TanStack Query** untuk fetch, cache, loading/error state, dan invalidation (bukan `location.reload()`).
- Gunakan **React Hook Form + Zod** untuk semua form.
- Gunakan komponen **shadcn/ui** dan pertahankan tema wajib dari `docs/DESIGN.md`: **biru & putih** sesuai proyek lama (`#0b63d6`, `#094ea8`, `#ffffff`, `#f6f8fb`) dan **gold/amber** khusus **Member/VIP** (`#facc15`, `#d97706`).
- **Dilarang** menyimpan token auth di `localStorage` atau menjadikan harga/total dari client sebagai kebenaran.

---

## 5. Larangan Keras

1. **Jangan** memodifikasi folder proyek lama `C:\laragon\www\BookingLapanganKel2`.
2. **Jangan** membaca, menyalin, menampilkan, atau meng-commit isi rahasia dari file `.env` mana pun.
3. **Jangan** meniru bug/celah keamanan proyek lama (price tampering, tanpa locking, raw SQL concat, endpoint tanpa auth seperti `users_hapus.php`, mutasi via `GET`, unrestricted upload, trigger SQL duplikat dengan kode PHP).
4. **Jangan** menambahkan fitur di luar `PRD.md` (termasuk poin di bagian "Usulan") tanpa persetujuan user terlebih dahulu.
5. **Jangan** meng-install package baru yang belum direncanakan tanpa memberi tahu alasan dan meminta persetujuan user.
6. **Jangan** menebak aturan bisnis yang masih tercantum di bagian **Pertanyaan Terbuka**.
7. **Jangan** menandai tugas `[x]` di `docs/TODO.md` sebelum langkah verifikasinya benar-benar dijalankan dan lulus.
8. **Jangan** menggunakan perintah destruktif (seperti `migrate:fresh` pada data penting atau `rm -rf`) tanpa konfirmasi user.

---

## 6. Cara Melapor Setelah Menyelesaikan Tugas

### 6.1 Auto-Commit Setelah Verifikasi
- Setiap kali menyelesaikan suatu perubahan/tugas dan **lulus verifikasi** (`php artisan test` untuk backend dan/atau `npm run lint`, `tsc --noEmit`, `npm run build` untuk frontend sesuai cakupan perubahan), **langsung lakukan `git add` + `git commit`** menggunakan format Conventional Commits (`feat(...)`, `fix(...)`, `docs`, `test(...)`, `chore`).
- Selalu periksa `git status --short` sebelum commit agar file terlarang (`.env`, `.env.local`, `vendor/`, `node_modules/`, `.next/`, `storage/app/private/`) tidak ikut ter-commit.
- Jangan melakukan `git push` otomatis kecuali pemilik proyek memintanya secara eksplisit.

### 6.2 Format Laporan
Setiap kali selesai mengerjakan satu tugas (atau batch tugas kecil), laporkan dengan struktur singkat ini:
1. **Ringkasan hasil:** Apa yang dikerjakan, ID TODO / ID Fitur PRD terkait, dan **hash commit Git** terbaru.
2. **File yang dibuat/diubah:** Gunakan tautan file yang jelas.
3. **Hasil verifikasi:** Perintah tes/build/lint yang dijalankan beserta hasilnya.
4. **Catatan mentor (jika menyentuh JS/Next.js/React):** 1–3 kalimat penjelasan konsep baru agar pemilik proyek makin paham.
5. **Langkah berikutnya:** ID tugas berikutnya sesuai `docs/TODO.md`.

---

## 7. Kapan Harus Berhenti dan Bertanya

**Berhenti segera** dan tanya user sebelum melanjutkan apabila:
- Ada poin di **Pertanyaan Terbuka** (`docs/PRD.md`) yang memengaruhi tugas yang akan dikerjakan dan belum diputuskan.
- Ditemukan konflik antara kode lama, skema database, dan dokumen perencanaan.
- Perlu mengubah desain skema database secara besar atau mengubah kontrak API yang sudah dipakai frontend.
- Perlu menambah dependency/package besar di luar stack yang sudah disepakati.
- Sebuah error muncul berulang setelah 2 percobaan perbaikan dan memerlukan keputusan arsitektur/lingkungan (mis. konfigurasi Laragon/PHP/Node/SMTP).
- Akan melakukan tindakan berisiko kehilangan data atau menghapus file proyek.
