# Workflow Pengembangan

**Proyek:** BookLapanganBaru  
**Dokumen Acuan:** [PRD.md](./PRD.md), [DESIGN.md](./DESIGN.md), [TODO.md](./TODO.md)

---

## 1. Urutan Pengerjaan

Pengerjaan dilakukan bertahap agar selalu ada bagian yang bisa dites dan tidak menumpuk error di akhir:

1. **Tahap 1 — Setup & Fondasi**: Inisialisasi Git monorepo, skeleton Laravel 13 (`backend/`), Sanctum SPA cookie, CORS, skeleton Next.js 16.5.3 (`frontend/`), Tailwind + shadcn/ui + TanStack Query + RHF + Zod, dan database kosong MySQL di Laragon. *(Jangan dilakukan sebelum dokumen perencanaan disetujui!)*
2. **Tahap 2 — Backend (Database → Auth → Core Booking → Member → Riwayat → Admin → Scheduler)**:
   - Migration + Model + Factory + Seeder terlebih dahulu.
   - Autentikasi Sanctum SPA + OTP + Reset Password.
   - Endpoint publik & profil user.
   - Service booking reguler dengan `DB::transaction()` + `lockForUpdate()` + perhitungan harga server-side.
   - Service membership & hold slot.
   - Riwayat, reschedule, dan pengajuan refund.
   - Endpoint panel admin + kebijakan otorisasi (Policy/Middleware).
   - Artisan Command & Scheduler otomatis.
3. **Tahap 3 — Frontend (Layout & Design System → Auth → Publik → User/Booking → Member → Riwayat → Admin)**:
   - Bangun `lib/api.ts`, theme warna & font `Inter`/`Poppins`, dan layout publik + admin terlebih dahulu.
   - Bangun halaman auth sebelum fitur booking yang membutuhkan login.
   - Gunakan data API nyata secara bertahap.
4. **Tahap 4 — Integrasi End-to-End**: Uji seluruh alur dari browser Next.js ke Laravel API di Laragon (cookie Sanctum, CSRF, upload & unduh file privat, timer hold, email OTP via Mailpit/log).
5. **Tahap 5 — Testing & Hardening**: Feature test PHPUnit/Pest (khususnya tes double booking & price tampering), verifikasi lint/build Next.js, audit keamanan akhir, dan perapihan README.

---

## 2. Cara Menjalankan Proyek di Laragon (Rencana Setelah Tahap Setup)

### 2.1 Prasyarat Lingkungan Lokal
Hasil pengecekan mesin saat perencanaan:
- **PHP:** `8.4.12` (memenuhi syarat Laravel 13: PHP 8.3+)
- **Composer:** `2.10.2`
- **Node.js:** `v24.14.0` LTS
- **npm:** `11.9.0`
- **MySQL (Laragon):** `8.0.30`
- **Email Dev:** Mailpit (atau `MAIL_MAILER=log` untuk melihat OTP & link reset di `storage/logs/laravel.log`)

### 2.2 Konfigurasi Domain & Port untuk Sanctum SPA Cookie
Gunakan salah satu opsi (disarankan **Opsi A** untuk awal karena paling sederhana):

- **Opsi A (`localhost` beda port):**
  - Backend: `http://localhost:8000`
  - Frontend: `http://localhost:3000`
  - `.env` Backend:
    - `APP_URL=http://localhost:8000`
    - `FRONTEND_URL=http://localhost:3000`
    - `SANCTUM_STATEFUL_DOMAINS=localhost:3000,127.0.0.1:3000`
    - `SESSION_DOMAIN=localhost`
    - `SESSION_SECURE_COOKIE=false`
  - `.env.local` Frontend:
    - `NEXT_PUBLIC_API_URL=http://localhost:8000`
  - *(Pastikan selalu memakai `localhost`, jangan dicampur dengan `127.0.0.1` agar cookie tidak ditolak browser.)*

- **Opsi B (Pretty URL Laragon `*.test`):**
  - Backend: `http://api.booklapangan.test`
  - Frontend: `http://booklapangan.test` (reverse proxy ke `:3000`)
  - `SANCTUM_STATEFUL_DOMAINS=booklapangan.test`
  - `SESSION_DOMAIN=.booklapangan.test`

### 2.3 Menjalankan di Lokal
1. **Pastikan MySQL aktif** dari aplikasi Laragon (*Start All* atau aktifkan MySQL saja).
2. Dari root proyek, jalankan backend Laravel dan frontend Next.js bersamaan:
   ```powershell
   cd C:\laragon\www\BookLapanganBaru
   npm run dev
   ```
   Frontend tersedia di `http://localhost:3000`, backend di `http://localhost:8000`. Tekan `Ctrl+C` untuk menghentikan keduanya.
3. **Scheduler (hanya saat menguji auto-release hold / selesai otomatis)** tetap dijalankan di terminal terpisah:
   ```powershell
   cd C:\laragon\www\BookLapanganBaru\backend
   php artisan schedule:work
   ```
   *(Di Windows produksi/demo permanen, gunakan Task Scheduler menjalankan `php artisan schedule:run` setiap menit.)*

> **Tips Laragon Windows:** Gunakan Windows PowerShell atau Terminal Laragon. Jangan jalankan `rm -rf` atau operator `&&` di PowerShell 5.1; pisahkan perintah dengan `;`.

---

## 3. Aturan Branch & Commit (Git)

Karena ini **monorepo**, cukup **1 repository Git** di root `C:\laragon\www\BookLapanganBaru`.

### 3.1 Branch
- `main`: selalu stabil dan sudah dites.
- `feat/<id-todo>-<nama-singkat>` untuk fitur baru (contoh: `feat/be-05-booking-checkout`).
- `fix/<nama-singkat>` untuk perbaikan bug.
- `docs/<nama-singkat>` untuk pembaruan dokumentasi.

### 3.2 Format Commit (Conventional Commits)
Gunakan awalan berikut dengan pesan singkat dan jelas (bahasa Indonesia atau Inggris konsisten):
- `feat(backend): ...` / `feat(frontend): ...`
- `fix(backend): ...` / `fix(frontend): ...`
- `docs: ...`
- `test(backend): ...` / `test(frontend): ...`
- `chore: ...`

Contoh:
```text
docs: tambah dokumen perencanaan awal PRD, DESIGN, WORKFLOW, TODO, AGENT
feat(backend): tambah endpoint checkout booking dengan row locking
feat(frontend): buat halaman pilih slot lapangan dengan TanStack Query
```

**Larangan Git:**
- Jangan commit `.env`, `.env.local`, `vendor/`, `node_modules/`, `.next/`, atau file upload pengguna di `storage/app/private/`.

### 3.3 Kebijakan Auto-Commit AI Agent
- Setiap perubahan yang telah selesai dikerjakan dan **lulus verifikasi** wajib langsung di-commit ke Git (`git add` lalu `git commit` dengan format Conventional Commits) tanpa menunggu instruksi commit terpisah.
- Sebelum commit, periksa `git status --short` untuk memastikan tidak ada file rahasia atau hasil build lokal yang ikut masuk.
- `git push` tetap hanya dijalankan saat diminta oleh pemilik proyek.

---

## 4. Strategi Testing

### 4.1 Backend (Laravel 13 — PHPUnit / Pest)
Jalankan dari `backend/`:
```powershell
php artisan test
```
Fokus tes wajib:
1. **Autentikasi & Otorisasi**: register langsung aktif + auto-login, login email/username (termasuk case-sensitive username), akun nonaktif ditolak `403`, rate limit auth mengembalikan `429`, non-admin ditolak `403` pada `/api/v1/admin/*`, user A tidak bisa mengakses/mengubah/menghapus booking atau file bukti bayar user B.
2. **Pencegahan Double Booking**: dua transaksi checkout atau hold pada slot yang sama — yang kedua wajib mendapat `409 Conflict` dan tidak membuat booking ganda.
3. **Integritas Harga Server-Side**: kirim field palsu (`harga: 1`, `total_amount: 1`, `jumlah_refund: 9999999`) — pastikan backend mengabaikan atau menghitung ulang sesuai harga DB.
4. **Reschedule & Refund**: batas waktu, kuota 1x reguler, kuota 3x member, refund proporsional DP.
5. **Verifikasi Pembayaran**: validasi idempotent (tidak mencatat keuangan dua kali), tolak `tidak_valid`, pelunasan tunai offline.
6. **Upload File**: menolak file `.php` / file menyamar selain JPG/PNG/PDF dan file melebihi batas ukuran.
7. **Scheduler**: hold expired terlepas, booking lewat berubah `selesai`, member expired jadi `nonaktif`.

### 4.2 Frontend (Next.js 16.5.3)
Jalankan dari `frontend/`:
```powershell
npm run lint
npm run build
```
Checklist manual tiap fitur UI:
- Tampilan responsif (mobile 375px, tablet 768px, desktop 1280px+).
- Loading state, empty state, dan error state API tampil rapi (tidak layar putih/console error).
- Timer countdown berubah merah saat < 60 detik dan menangani waktu habis.
- Refresh halaman setelah login tetap menjaga sesi (cookie Sanctum valid).

---

## 5. Syarat Sebuah Tugas Dianggap Selesai (Definition of Done)

Sebuah tugas di [TODO.md](./TODO.md) baru boleh dicentang `[x]` jika **semua** syarat ini terpenuhi:
1. Kode mengikuti arsitektur & kontrak API di [DESIGN.md](./DESIGN.md) dan aturan di [PRD.md](./PRD.md).
2. Validasi input ada di backend (Form Request) dan frontend (Zod bila ada form).
3. Tidak ada celah keamanan dasar (auth/role/policy terpasang, tanpa raw SQL concatenation, tanpa harga dari client).
4. Verifikasi otomatis/manual yang tertulis di baris TODO sudah dijalankan dan **lulus**.
5. Tidak ada error di console browser maupun `storage/logs/laravel.log`.
6. Perubahan sudah rapi (kode backend diformat dengan Laravel Pint jika tersedia, frontend lolos `npm run lint` dan TypeScript check).
7. Tidak mengubah folder proyek lama (`C:\laragon\www\BookingLapanganKel2`).
