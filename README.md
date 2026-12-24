# SportField (`BookLapanganBaru`)

> **Status Proyek:** Selesai dibangun & terverifikasi penuh (Backend Laravel 13 REST API + Frontend Next.js 16.5.3 App Router).

Aplikasi pemesanan lapangan badminton modern (**SportField**) dengan penguncian jadwal otomatis per klik (`DB::transaction()` + `lockForUpdate()`), perhitungan harga & refund 100% di backend, sistem Member VIP bertema emas, serta Panel Admin lengkap.

## Arsitektur & Teknologi

- **`backend/`** — Laravel 13 (PHP 8.3+), Laravel Sanctum mode SPA (cookie HTTP-Only), MySQL 8
- **`frontend/`** — Next.js `16.5.3` (App Router), TypeScript, Tailwind CSS v4, shadcn/ui, TanStack Query, React Hook Form, Zod, Framer Motion, Recharts, `qrcode.react`

## Fitur Utama

- **Booking Reguler & Kunci Slot Per Klik:** Klik jam tersedia di `/lapangan` langsung mengunci slot **7 menit** di server (`POST /api/v1/bookings/slots/hold`) agar tidak bisa dipilih user lain. Mendukung keranjang multi-lapangan, produk tambahan (`booking_produks`), pembayaran DP **50%** atau Lunas, reschedule 1x, dan pembatalan/refund **per sesi** (batas 5 jam).
- **Membership VIP (Aksen Gold/Amber):** Wizard 4 langkah di `/member` dengan kunci slot **10 menit**, aturan maks 1 slot per minggu ISO (boleh lintas bulan untuk paket 2–3 bulan), reschedule 3x **dalam masa aktif paket**, dan kartu QR VIP.
- **Panel Admin Lengkap (`/admin`):** Dashboard KPI + 3 grafik Recharts, CRUD Lapangan & Produk, Jam Operasional & Matrix Slot Toggle + Sinkronisasi 150 hari, Walk-In & Invoice A4 siap cetak, Validasi Pembayaran & Pelunasan Tunai, Persetujuan Refund (upload bukti privat), Validasi/Penolakan Member, Keuangan & Auto-Sync Pengeluaran, Manajemen User/Admin, dan Scheduler (`bookings:release-expired`, `bookings:complete-past`, `members:deactivate-expired`, `schedules:sync`).

---

## Panduan Instalasi Lokal (Laragon / Windows & Umum)

### Prasyarat
- PHP `8.3+`, Composer `2.x`, MySQL `8.0+` (Laragon)
- Node.js LTS (`20+` / `24 LTS`) & npm

### 1. Setup Backend (`backend/`)
```powershell
cd backend
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan storage:link
```
Pastikan database MySQL `sportfield` sudah dibuat di Laragon dan konfigurasi `.env` sesuai (khususnya `DB_*`, `FRONTEND_URL=http://localhost:3000`, `SESSION_DOMAIN=localhost`, `SANCTUM_STATEFUL_DOMAINS=localhost:3000,127.0.0.1:3000`, serta `ADMIN_EMAIL` / `ADMIN_PASSWORD` sesuai kebutuhan lokal Anda):
```powershell
php artisan migrate --seed
php artisan serve --host=127.0.0.1 --port=8000
```
*(Opsional)* Jalankan scheduler otomatis saat pengembangan:
```powershell
php artisan schedule:work
```

### 2. Setup Frontend (`frontend/`)
```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
# Pastikan .env.local berisi: NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```
Buka browser ke **`http://localhost:3000`** *(penting: gunakan `localhost`, bukan `127.0.0.1`, agar cookie Sanctum konsisten dengan `SESSION_DOMAIN=localhost`)*.

### 3. Kredensial Demo & Email Testing Lokal
- **Akun Admin Awal (`AdminSeeder`):** membaca variabel `ADMIN_EMAIL` & `ADMIN_PASSWORD` di `.env` Anda (nilai contoh di `.env.example`: email `admin@sportfield.local`, username `admin`, password placeholder `ChangeMe123` — segera ubah pada lingkungan produksi).
- **Email Link Verifikasi & Reset Password (`MAIL_MAILER=log`):** pada mode lokal default, email link verifikasi akun dan link reset password tercatat otomatis di `backend/storage/logs/laravel.log` (atau gunakan Mailpit/SMTP jika aktif). Klik URL `/verifikasi-email?token=...&email=...` tersebut di browser untuk langsung mengaktifkan akun secara otomatis.

---

## Menjalankan Pengujian & Build Check

### Backend (PHPUnit)
```powershell
cd backend
php artisan test --filter=DoubleBooking
php artisan test --filter=Pricing
php artisan test
```

### Frontend (ESLint, TypeScript, Production Build)
```powershell
cd frontend
npm run lint
npx tsc --noEmit
npm run build
```

---

## Dokumentasi Perencanaan

| Dokumen | Isi |
|---|---|
| [`AGENTS.md`](./AGENTS.md) | Instruksi ringkas untuk AI agent |
| [`docs/PRD.md`](./docs/PRD.md) | Kebutuhan produk, fitur ber-ID & file sumber lama, serta aturan bisnis |
| [`docs/DESIGN.md`](./docs/DESIGN.md) | Arsitektur, ERD Mermaid, skema database, endpoint REST API, RBAC, dan design tokens |
| [`docs/WORKFLOW.md`](./docs/WORKFLOW.md) | Urutan pengerjaan, panduan Laragon, aturan Git, dan Definition of Done |
| [`docs/TODO.md`](./docs/TODO.md) | Checklist tugas per tahap lengkap dengan ID & hasil verifikasi |
| [`docs/AGENT.md`](./docs/AGENT.md) | Standar kode, larangan, format laporan, dan panduan mentoring |
