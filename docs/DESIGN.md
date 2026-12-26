# Design & Architecture Document

**Proyek:** SportField (`BookLapanganBaru`)  
**Versi Dokumen:** 1.2 (Final — Semua Pertanyaan Terbuka Terjawab)  
**Dokumen Acuan:** [PRD.md](./PRD.md)

> [!NOTE]
> Semua keputusan arsitektur di dokumen ini ditulis ramah untuk developer yang sudah mahir PHP/Laravel dan masih pemula di JavaScript/TypeScript.

---

## 1. Arsitektur Sistem

Aplikasi menggunakan pola **Monorepo** (1 Git repository) dengan pemisahan total antara **Backend (REST API)** dan **Frontend (Web App)**. Keduanya punya folder, dependency (`composer.json` vs `package.json`), dan file `.env` masing-masing.

```mermaid
flowchart LR
    Browser["Browser Pengguna / Admin"]
    Next["Frontend (Next.js 16.5.3 App Router)\nhttp://localhost:3000"]
    Laravel["Backend (Laravel 13 REST API)\nhttp://localhost:8000 (atau domain Laragon)"]
    DB[("MySQL 8.0\nDatabase Baru")]
    Storage[("Laravel Storage\npublic & private disk")]
    Mail["Mailpit / SMTP\n(OTP & Reset Password)"]
    Sched["Laravel Scheduler\n(Artisan Commands)"]

    Browser <-->|"Halaman & UI"| Next
    Browser <-->|"REST API JSON + Cookie Sanctum (XSRF-TOKEN)"| Laravel
    Next -.->|"SSR fetch publik (opsional)"| Laravel
    Laravel <--> DB
    Laravel <--> Storage
    Laravel --> Mail
    Sched --> Laravel
```

### 1.1 Teknologi & Versi

| Lapisan | Teknologi | Catatan Versi (Terverifikasi di Mesin Lokal) |
|---|---|---|
| Backend | Laravel 13 | PHP `8.4.12` (memenuhi syarat minimal PHP 8.3+), Composer `2.10.2` |
| Autentikasi | Laravel Sanctum (mode SPA cookie) | Session `HttpOnly` cookie + CSRF cookie (`/sanctum/csrf-cookie`) |
| Database | MySQL | Laragon MySQL `8.0.30` (`utf8mb4_unicode_ci`) |
| Frontend | Next.js 16 App Router | Minimal `16.5.3`, TypeScript strict, Node.js `v24.14.0` (LTS), npm `11.9.0` |
| Styling & UI | Tailwind CSS + shadcn/ui + Lucide Icons | Menggantikan Tailwind CDN, SweetAlert2, FontAwesome, dan AdminLTE 3 |
| Data Fetching | TanStack Query v5 | Pengganti `fetch` + `location.reload()` manual di proyek lama |
| Form & Validasi | React Hook Form + Zod | Validasi instan di sisi client, tetap divalidasi ulang di Form Request Laravel |
| Grafik | Recharts (via komponen chart shadcn/ui) | Menggantikan Chart.js CDN |
| QR Code | `qrcode.react` (atau sejenis saat implementasi) | Menggantikan `qrcodejs` CDN |

### 1.2 Cara Kerja Autentikasi Sanctum Mode SPA (Ramah Pemula JS)

Bayangkan **session Laravel seperti biasa**, bedanya HTML-nya dibuat oleh Next.js, bukan Blade:
1. Sebelum login/register, frontend memanggil `GET /sanctum/csrf-cookie` (dengan `credentials: 'include'`). Backend mengirim cookie `XSRF-TOKEN`.
2. Saat submit login/register, frontend mengirim `POST /api/v1/auth/login` atau `POST /api/v1/auth/register` beserta header `X-XSRF-TOKEN` dan `credentials: 'include'`.
3. Laravel memeriksa kredensial (atau membuat akun langsung aktif) dan mengirim cookie session `HttpOnly` (JS di browser **tidak** bisa membacanya — aman dari XSS).
4. Semua request berikutnya ke `/api/v1/...` otomatis menyertakan cookie tersebut, sehingga `auth:sanctum` mengenali `$request->user()`.
5. Frontend memasang idle timer global (`IdleLogoutGuard`) selama 45 menit; jika tidak ada aktivitas, frontend memanggil `/auth/logout`, membersihkan cache auth, dan mengarahkan ke `/login?reason=idle`. Backend juga memakai `SESSION_LIFETIME=45` sebagai pengaman tambahan.
6. Syarat agar cookie bekerja di Laragon: frontend dan backend harus dianggap **same-site** (misalnya sama-sama `localhost` beda port: `localhost:3000` & `localhost:8000`, **atau** sama-sama subdomain `*.test`: `app.booklapangan.test` & `api.booklapangan.test` dengan `SESSION_DOMAIN=.booklapangan.test`).

### 1.3 Penanganan Aturan Bisnis Wajib

1. **Pencegahan Double Booking (`F-BKG-03`, `F-MBR-01`, `F-RWY-02`, `F-RWY-04`, `F-ADM-04`, `F-ADM-07`)**:
   - Semua penulisan slot dibungkus `DB::transaction(function () { ... })`.
   - Sebelum mengubah status slot, baris `jadwal_detail` dikunci dengan `->lockForUpdate()` (diurutkan berdasarkan `id_detail` untuk mencegah *deadlock*).
   - Tabel `jadwal_detail` memiliki **UNIQUE KEY** `(id_jadwal_harian, id_jadwal_waktu)` dan `jadwal_harian` memiliki **UNIQUE KEY** `(id_lapangan, tanggal)` sebagai jaring pengaman level database.
   - Jika request kedua mencoba mengunci slot yang baru saja diambil request pertama, transaksi menunggu lock lalu membaca status terbaru (`hold`/`dibooking`) dan langsung mengembalikan HTTP `409 Conflict`.
2. **Perhitungan Harga & Total di Backend (`F-BKG-02`–`05`, `F-MBR-01`, `F-RWY-03`, `F-ADM-04`)**:
   - Request client **tidak boleh** mengirim `harga`, `total_amount`, `dp_amount`, atau `jumlah_refund`.
   - Service class khusus (`PricingService` / `BookingService` / `MemberService` / `RefundService`) selalu membaca harga dari tabel `lapangan` dan `produk` di database lalu menyimpan *snapshot* harga pada `detail_booking` / `member_jadwal` agar riwayat tidak berubah bila tarif lapangan berubah di masa depan.

### 1.4 Perbaikan Keamanan dari Proyek Lama

| Celah di Proyek Lama | File Sumber Lama | Perbaikan di Versi Baru |
|---|---|---|
| Price tampering (harga dari POST/Session) | `booking.php`, `process_checkout.php`, `verifikasi_payment.php`, `member.php` | Harga selalu dibaca & dihitung ulang di Service Laravel dari DB |
| Race condition / double booking | `process_checkout.php`, `member.php` | `DB::transaction()` + `lockForUpdate()` + unique index DB |
| Endpoint hapus user tanpa auth | `admin/users_hapus.php` | Middleware `auth:sanctum` + `role:admin` + Policy + HTTP `DELETE` |
| State-changing lewat `GET` (CSRF) | `admin/pembayaran_validasi.php`, `admin/member.php`, `admin/lapangan_hapus.php`, `admin/pengaturan.php` | Wajib `POST`/`PATCH`/`DELETE` + CSRF Sanctum |
| SQL Injection (concat string) | `proses_pembayaran.php`, `cancel_booking.php`, `pembatalan_proses.php`, `booking.php`, `keuangan.php`, dll. | Eloquent ORM & parameterized Query Builder |
| Unrestricted file upload | `proses_pembayaran.php`, `member.php`, `update_profile.php` | Validasi `mimes`, `mimetypes`, `max`, nama UUID acak, private disk untuk bukti bayar/refund |
| Hardcode admin ID `!= 1` | `include_user/header.php`, `riwayat/riwayat.php` | Otorisasi murni dari `users.role` |
| Case-sensitive path `../Auth/login.php` | `admin/auth_check.php` | Routing REST API terpusat & redirect di Next.js |
| Duplikasi trigger SQL + kode PHP di `keuangan` | `trg_after_pembayaran_update` + `admin/pembayaran_validasi.php` | Satu pintu pencatatan di `KeuanganService` dalam transaksi yang sama |
| File debug & credential seed hardcoded | `check_*.php`, `test_*.php`, `auth/php/create_admin.php` | Tidak dibawa; gunakan `DatabaseSeeder` dengan env/password aman |

---

## 2. Entity Relationship Diagram (ERD)

Skema berikut adalah rancangan bersih versi baru yang tetap setia pada `bookinglapanganb23`, sekaligus memperbaiki bug skema lama (`member.status` ditambah `pending` & `ditolak`; `history_ubah_jadwal.id_detail_booking` menjadi nullable; `jadwal_detail` diberi unique key dan FK ke `booking` & `member_jadwal`).

```mermaid
erDiagram
    users ||--o{ bookings : "membuat"
    users ||--o{ members : "mendaftar"
    users ||--o{ pembatalan_bookings : "mengajukan"
    users ||--o{ history_ubah_jadwals : "melakukan"
    users ||--o{ pengeluarans : "mencatat"
    users ||--o{ sarans : "mengirim (opsional)"

    lapangans ||--o{ jadwal_waktus : "memiliki master slot"
    lapangans ||--o{ jadwal_harians : "memiliki jadwal"
    lapangans ||--o{ bookings : "dipesan"
    lapangans ||--o{ members : "paket lapangan"
    lapangans ||--o{ member_jadwals : "dipakai"

    jadwal_harians ||--o{ jadwal_details : "memiliki slot harian"
    jadwal_waktus ||--o{ jadwal_details : "menjadi referensi"
    jadwal_waktus ||--o{ detail_bookings : "dipilih"

    bookings ||--o{ detail_bookings : "memiliki sesi"
    bookings ||--o{ booking_produks : "memiliki produk tambahan"
    produks ||--o{ booking_produks : "dipilih pada"
    bookings ||--o{ pembayarans : "memiliki transaksi"
    bookings ||--o{ jadwal_details : "mengunci slot"
    bookings ||--o{ keuangans : "tercatat"
    pengeluarans ||--o| keuangans : "tersinkron pengeluaran"

    members ||--o{ member_jadwals : "memiliki jadwal rutin"
    members ||--o{ history_ubah_jadwals : "log ubah member"

    member_jadwals ||--o{ jadwal_details : "mengunci slot member"
    detail_bookings ||--o| pembatalan_bookings : "dibatalkan"
    detail_bookings ||--o{ history_ubah_jadwals : "log ubah reguler"

    pembayarans ||--o| keuangans : "tercatat pemasukan"

    users {
        bigint id PK
        string nama
        string username UK
        string email UK
        string password
        string no_hp
        string foto_profil
        string pekerjaan
        string pekerjaan_lain
        string otp_code
        datetime otp_expires_at
        boolean is_verified
        string role
        string status
        datetime last_login_at
        timestamps ts
    }

    lapangans {
        bigint id PK
        string nama_lapangan
        string tipe
        decimal harga_per_jam
        decimal harga_per_jam_member
        text deskripsi
        string foto
        string status
        timestamps ts
    }

    jam_operasionals {
        bigint id PK
        string hari UK
        time jam_buka
        time jam_tutup
        timestamps ts
    }

    jadwal_waktus {
        bigint id PK
        bigint lapangan_id FK
        time jam_mulai
        time jam_selesai
        timestamps ts
    }

    jadwal_harians {
        bigint id PK
        bigint lapangan_id FK
        date tanggal
        string hari
        string status_hari
        timestamps ts
    }

    jadwal_details {
        bigint id PK
        bigint jadwal_harian_id FK
        bigint jadwal_waktu_id FK
        string status
        bigint booking_id FK
        bigint member_jadwal_id FK
        timestamps ts
    }

    bookings {
        bigint id PK
        string kode_booking UK
        bigint user_id FK
        bigint lapangan_id FK
        string tipe_booking
        date tanggal
        datetime expired_at
        string status
        decimal dp_amount
        decimal total_amount
        decimal remaining_amount
        string payment_status
        string payment_method
        text alasan_penolakan
        bigint approved_by FK
        datetime approved_at
        timestamps ts
    }

    detail_bookings {
        bigint id PK
        bigint booking_id FK
        bigint jadwal_waktu_id FK
        decimal harga
        string status
        timestamps ts
    }

    booking_produks {
        bigint id PK
        bigint booking_id FK
        bigint produk_id FK
        string nama_produk_snapshot
        decimal harga_satuan
        int qty
        decimal subtotal
        timestamps ts
    }

    pembayarans {
        bigint id PK
        bigint booking_id FK
        string tipe
        string bukti_pembayaran
        decimal amount
        string method
        string status_verifikasi
        bigint verified_by FK
        datetime verified_at
        timestamps ts
    }

    members {
        bigint id PK
        string kode_member UK
        bigint user_id FK
        bigint lapangan_id FK
        int durasi_bulan
        date tanggal_mulai
        date tanggal_berakhir
        string bukti_pembayaran
        string method
        decimal total_bayar
        string status
        text alasan_penolakan
        timestamps ts
    }

    member_jadwals {
        bigint id PK
        bigint member_id FK
        bigint lapangan_id FK
        date tanggal_booking
        time jam_mulai
        time jam_selesai
        decimal harga_per_jam_member
        bigint jadwal_detail_id FK
        string status
        timestamps ts
    }

    history_ubah_jadwals {
        bigint id PK
        bigint detail_booking_id FK
        bigint member_id FK
        string tipe
        date tanggal_lama
        string jam_lama
        date tanggal_baru
        string jam_baru
        bigint lapangan_id FK
        bigint user_id FK
        datetime waktu_ubah
    }

    pembatalan_bookings {
        bigint id PK
        bigint detail_booking_id FK
        bigint member_jadwal_id FK
        bigint user_id FK
        string nama_lapangan
        date tanggal_main
        string jam_main
        string nama_pengaju
        string bank_ewallet
        string nomor_rekening
        string atas_nama
        decimal jumlah_refund
        string status
        string bukti_refund
        text keterangan
        datetime requested_at
        datetime processed_at
        bigint processed_by FK
    }

    produks {
        bigint id PK
        string nama_produk
        decimal harga
        string kategori
        text deskripsi
        string foto
        string status
        timestamps ts
    }

    keuangans {
        bigint id PK
        date tanggal
        string jenis
        string kategori
        text keterangan
        decimal jumlah
        string sumber
        bigint booking_id FK
        bigint pembayaran_id FK
        bigint pengeluaran_id FK
        bigint updated_by FK
        timestamps ts
    }

    pengeluarans {
        bigint id PK
        date tanggal
        string kategori
        text keterangan
        decimal jumlah
        bigint input_by FK
        bigint updated_by FK
        timestamps ts
    }

    sarans {
        bigint id PK
        bigint user_id FK
        string nama
        string email
        string kategori
        int rating
        text pesan
        boolean is_anonim
        timestamps ts
    }

    fasilitas {
        bigint id PK
        string icon
        string nama
        string deskripsi
        timestamps ts
    }

    faqs {
        bigint id PK
        text pertanyaan
        text jawaban
        timestamps ts
    }

    web_configs {
        bigint id PK
        int total_lapangan
        string jam_operasional
        int min_dp_persen
        timestamps ts
    }

    log_sinkronisasis {
        bigint id PK
        datetime waktu_sinkron
        int jumlah_lapangan
        int jumlah_jadwal_harian
        int jumlah_jadwal_waktu
        text pesan
        timestamps ts
    }
```

> Catatan: Reset password memakai tabel standar Laravel `password_reset_tokens` sehingga lebih aman dan tidak memenuhi tabel `users`.

---

## 3. Rincian Tabel Penting & Perbaikan dari Proyek Lama

| Tabel Baru | Tabel Lama | Perubahan Utama |
|---|---|---|
| `users` | `users` | `id` bigint PK, `username` dibuat **UNIQUE** (*case-insensitive*), `reset_token` dipindah ke tabel `password_reset_tokens`; `role` (`admin`, `member`, `user`), `status` (`aktif`, `nonaktif`). Registrasi baru langsung `is_verified = true` tanpa alur verifikasi email (tabel `email_verification_tokens` dipertahankan sebagai skema lama). |
| `lapangans` | `lapangan` | Kolom sama (`nama_lapangan`, `tipe`, `harga_per_jam`, `harga_per_jam_member`, `deskripsi`, `foto`, `status`). |
| `jam_operasionals` | `jam_operasional` | Tambah UNIQUE KEY pada `hari` (`Senin`–`Minggu`). |
| `jadwal_waktus` | `jadwal_waktu` | Tambah UNIQUE KEY `(lapangan_id, jam_mulai, jam_selesai)`. |
| `jadwal_harians` | `jadwal_harian` | UNIQUE KEY `(lapangan_id, tanggal)`. `status_hari`: `tersedia`, `penuh`, `libur`. |
| `jadwal_details` | `jadwal_detail` | **Wajib** UNIQUE KEY `(jadwal_harian_id, jadwal_waktu_id)`; FK `booking_id` (`nullOnDelete`) dan `member_jadwal_id` (`nullOnDelete`); `status`: `tersedia`, `hold`, `dibooking`. |
| `bookings` | `booking` | Tambah `kode_booking` unik (contoh: `RGLR-20261222-0001`). Hapus ketergantungan kolom teks `info_produk` (diganti tabel `booking_produks`). `status`: `hold`, `menunggu`, `belum_lunas`, `disetujui`, `selesai`, `ditolak`, `dibatalkan` (standarisasi snake_case, perbaiki spasi `'belum lunas'`). `payment_status`: `belum_bayar`, `menunggu_verifikasi`, `dp_bayar`, `lunas`, `dibatalkan`. |
| `detail_bookings` | `detail_booking` | FK ke `bookings` (`cascadeOnDelete`) & `jadwal_waktus`. Menyimpan snapshot `harga` dan kolom **`status`** (`aktif`, `dibatalkan`) untuk mendukung pembatalan **per sesi**. |
| `booking_produks` | *(tabel baru)* | Menyimpan rincian produk tambahan per booking (`booking_id`, `produk_id`, `nama_produk_snapshot`, `harga_satuan`, `qty`, `subtotal`) — menggantikan `booking.info_produk`. |
| `pembayarans` | `pembayaran` | FK ke `bookings` (di proyek lama tidak ada FK!). `tipe`: `DP`, `Pelunasan`. `status_verifikasi`: `menunggu`, `valid`, `tidak_valid`. **Tanpa trigger SQL** — pencatatan ke `keuangans` dikontrol oleh Service Laravel. |
| `members` | `member` | **Fix bug enum:** `status` menjadi `pending`, `aktif`, `nonaktif`, `ditolak`. Tambah `kode_member` unik (`MMBR00000001`) dan `alasan_penolakan` nullable (untuk aksi tolak member admin). `method`: `qris`, `bank_transfer`, `tunai`. |
| `member_jadwals` | `member_jadwal` | FK ke `members`, `lapangans`, dan `jadwal_details` (`nullOnDelete`). `status`: `pending`, `aktif`, `nonaktif`. |
| `history_ubah_jadwals` | `history_ubah_jadwal` | **Fix bug NOT NULL:** `detail_booking_id` menjadi **nullable** agar bisa mencatat reschedule member. `tipe`: `reguler`, `member`. |
| `pembatalan_bookings` | `pembatalan_booking` | Tambah kolom `bank_ewallet` terpisah (di proyek lama digabung ke teks `keterangan`). `status`: `pending`, `approved`, `rejected`. |
| `produks` | `produk` | Sama seperti proyek lama, direlasikan ke `booking_produks`. |
| `keuangans` | `keuangan` | Sama seperti proyek lama + index `(tanggal, jenis)`, FK `updated_by` ke `users`, dan FK nullable **`pengeluaran_id`** (`unique`, `cascadeOnDelete`) agar tersinkron otomatis dengan `pengeluarans`. |
| `pengeluarans` | `pengeluaran` | Sama seperti proyek lama. Setiap create/update/delete otomatis menyinkronkan baris terkait di `keuangans` via `KeuanganService`. |
| `sarans` | `saran` | Tambah FK nullable `user_id` ke `users` karena form sekarang wajib login. |
| `fasilitas`, `faqs`, `web_configs`, `log_sinkronisasis` | `fasilitas`, `faq`, `web_config`, `log_sinkronisasi` | Penamaan standar Laravel plural + timestamps. `web_configs.min_dp_persen` default **`50`**. |

---

## 4. Kontrak REST API (`/api/v1`)

### 4.1 Format Response Standar

**Sukses:**
```json
{
  "message": "Berhasil memuat data lapangan.",
  "data": { ... },
  "meta": { "current_page": 1, "per_page": 15, "total": 42 }
}
```
**Error Validasi (`422`):**
```json
{
  "message": "Data yang dikirim tidak valid.",
  "errors": {
    "email": ["Email sudah terdaftar."]
  }
}
```
**Error Konflik Double Booking (`409`):**
```json
{
  "message": "Maaf, slot 19:00 - 20:00 baru saja diambil pengguna lain."
}
```

### 4.2 Daftar Endpoint

#### A. Publik & Kontak (`F-PUB-01`, `F-PUB-02`, `F-BKG-01`, `F-BKG-04`)
| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/api/v1/public/home` | Publik | Data landing page: `web_config`, lapangan aktif, fasilitas, 3 testimoni terbaru, FAQ. |
| `GET` | `/api/v1/lapangan` | Publik | Daftar lapangan aktif (publik). |
| `GET` | `/api/v1/lapangan/{id}` | Publik | Detail lapangan aktif. |
| `GET` | `/api/v1/lapangan/{id}/slots?tanggal=YYYY-MM-DD&mode=reguler|member` | Publik | Slot jam & status ketersediaan (`tersedia`, `dibooking`, `hold_orang_lain`, `hold_saya`, `lewat`). |
| `GET` | `/api/v1/produk` | Publik | Daftar produk tambahan aktif. |
| `GET` | `/api/v1/testimoni?limit=6` | Publik | Daftar testimoni terbaru (nama di-mask menjadi `Pengguna` bila `is_anonim = true`). |
| `GET` | `/api/v1/faq` | Publik | Daftar FAQ. |
| `POST` | `/api/v1/saran` | User/Member/Admin | Kirim saran & masukan (`kategori`, `rating`, `pesan`, `is_anonim`). |

#### B. Autentikasi (`F-AUTH-01`–`03`)
| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/sanctum/csrf-cookie` | Publik | Mengambil cookie CSRF sebelum request mutasi. |
| `POST` | `/api/v1/auth/register` | Publik (throttle) | Registrasi user baru (unik username, `no_hp` wajib prefix `+62`), akun langsung aktif, dan otomatis login (set Sanctum cookie). |
| `GET` | `/api/v1/auth/check-availability?username=...&email=...` | Publik (throttle) | Cek keunikan username (*case-insensitive*) dan email di database. |
| `POST` | `/api/v1/auth/login` | Publik (throttle) | Login via email/username + password (set Sanctum cookie). |
| `POST` | `/api/v1/auth/logout` | Auth | Logout & invalidate session. |
| `POST` | `/api/v1/auth/forgot-password` | Publik (throttle) | Kirim link reset password ke email. |
| `POST` | `/api/v1/auth/reset-password` | Publik (throttle) | Reset password dengan token email. |
| `GET` | `/api/v1/auth/me` | Auth | Profil user login + status `is_member_active`. |

#### C. Dashboard & Profil User (`F-USR-01`, `F-USR-02`)
| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/api/v1/me/dashboard` | Auth | KPI user, grafik aktivitas bermain, jadwal reguler berikutnya, lapangan favorit, status member. |
| `PUT` | `/api/v1/me/profile` | Auth | Update profil (`nama`, `username`, `no_hp`, `pekerjaan`, `pekerjaan_lain`). Email tidak diubah. |
| `POST` | `/api/v1/me/profile/photo` | Auth | Upload/ganti foto profil (`multipart/form-data`). |

#### D. Booking Reguler & Pembayaran (`F-BKG-02`–`05`)
| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `POST` | `/api/v1/bookings/slots/hold` | Auth | Kunci 1 slot reguler saat klik jam (`DB::transaction()` + `lockForUpdate()`, hold **7 menit**). |
| `POST` | `/api/v1/bookings/slots/unhold` | Auth | Lepas 1 slot reguler yang sedang di-hold user sendiri. |
| `POST` | `/api/v1/bookings/checkout` | Auth | Mengunci slot (transaction + `lockForUpdate`), membuat booking `hold` per lapangan, menghitung subtotal di backend (kompatibel dengan hold per klik). |
| `GET` | `/api/v1/bookings/active-hold` | Auth | Mengambil daftar booking `hold` aktif milik user beserta sisa waktu (`expired_at`). |
| `POST` | `/api/v1/bookings/hold/cancel` | Auth | Melepas slot & menghapus booking `hold` milik user. |
| `POST` | `/api/v1/bookings/hold/payment` | Auth | Submit pembayaran (`multipart/form-data`): `booking_ids[]`, `produk_ids[]`, `metode_pembayaran` (`qris`/`bca`/`mandiri`), `payment_type` (`lunas`/`dp`), `bukti_pembayaran`. |

#### E. Membership (`F-MBR-01`)
| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/api/v1/members/status` | Auth | Status membership saat ini (`none`, `pending`, `aktif`, `tanggal_berakhir`). |
| `POST` | `/api/v1/members/slots/hold` | Auth | Hold 1 slot (transaction + `lockForUpdate`, validasi aturan 1 slot/minggu ISO). |
| `POST` | `/api/v1/members/slots/unhold` | Auth | Lepas 1 slot yang sedang di-hold user sendiri. |
| `POST` | `/api/v1/members/hold/reset` | Auth | Lepas semua slot hold member user. |
| `POST` | `/api/v1/members` | Auth | Final submit pendaftaran member (`multipart/form-data`: `lapangan_id`, `durasi_bulan`, `metode_pembayaran`, `bukti_pembayaran`). Slot diambil dari hold aktif & total dihitung backend. |

#### F. Riwayat, Reschedule & Pembatalan (`F-RWY-01`–`04`)
| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/api/v1/me/bookings` | Auth | Daftar sesi booking reguler milik user (untuk tab Riwayat Booking). |
| `GET` | `/api/v1/me/bookings/{id}` | Auth (Owner) | Detail booking reguler, rincian DP/sisa, status refund, & data QR Code. |
| `POST` | `/api/v1/me/bookings/sessions/{detailId}/reschedule` | Auth (Owner) | Ubah jadwal 1 sesi reguler (transaction + `lockForUpdate`, cek batas waktu & kuota 1x). |
| `POST` | `/api/v1/me/bookings/sessions/{detailId}/cancel-request` | Auth (Owner) | Ajukan pembatalan & refund (backend hitung `jumlah_refund`). |
| `GET` | `/api/v1/me/members` | Auth | Daftar paket membership milik user. |
| `GET` | `/api/v1/me/members/{id}` | Auth (Owner) | Detail membership, daftar sesi, sisa kuota ubah, data QR Code. |
| `POST` | `/api/v1/me/members/sessions/{memberJadwalId}/reschedule` | Auth (Owner) | Ubah jadwal 1 sesi member (transaction + `lockForUpdate`, cek kuota 3x, **wajib dalam masa aktif paket**, tanpa refund). |
| `GET` | `/api/v1/files/{type}/{filename}` | Auth (Owner/Admin) | Unduh/tampilkan file privat (`bukti-pembayaran`, `bukti-refund`) setelah cek Policy. |

#### G. Admin (`F-ADM-01`–`12`, semua wajib `auth:sanctum` + `role:admin`)
| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/api/v1/admin/dashboard` | KPI, grafik booking bulanan, status pie, keuangan bulanan, jumlah notifikasi. |
| `GET/POST` | `/api/v1/admin/lapangan` | List / tambah lapangan (multipart bila upload foto). |
| `GET/PUT/DELETE` | `/api/v1/admin/lapangan/{id}` | Detail / update / hapus lapangan. |
| `GET/PUT` | `/api/v1/admin/jam-operasional` | Lihat / update jam buka–tutup per hari. |
| `GET` | `/api/v1/admin/jadwal/waktu` | Daftar master `jadwal_waktu`. |
| `GET` | `/api/v1/admin/jadwal/harian` | Daftar `jadwal_harian` (pagination). |
| `GET` | `/api/v1/admin/jadwal/slots?lapangan_id=&tanggal=` | Tampilan matrix slot harian (`jadwal_view`). |
| `PATCH` | `/api/v1/admin/jadwal/slots/{detailId}/status` | Ubah status slot manual (`tersedia`/`dibooking`). |
| `POST` | `/api/v1/admin/jadwal/sync` | Jalankan sinkronisasi jadwal 150 hari ke depan. |
| `GET` | `/api/v1/admin/jadwal/sync-logs` | Riwayat log sinkronisasi. |
| `GET` | `/api/v1/admin/bookings` | List booking (filter tanggal, status, pagination) + statistik periode. |
| `POST` | `/api/v1/admin/bookings/walk-in` | Buat booking walk-in (transaction + locking + slot berurutan + produk opsional). |
| `GET/PUT` | `/api/v1/admin/bookings/{id}` | Detail / update status booking. |
| `POST` | `/api/v1/admin/bookings/{id}/reschedule` | Reschedule booking oleh admin (transaction + locking + hitung ulang total). |
| `GET` | `/api/v1/admin/bookings/{id}/invoice` | Data terstruktur invoice siap cetak. |
| `GET` | `/api/v1/admin/pembayaran` | List pembayaran (filter tanggal, status) + statistik. |
| `POST` | `/api/v1/admin/pembayaran/{id}/validate` | Body: `{ "aksi": "valid" | "tolak" }`. |
| `POST` | `/api/v1/admin/bookings/{id}/settle` | Pelunasan offline/tunai sisa tagihan. |
| `GET` | `/api/v1/admin/pembatalan` | List pengajuan pembatalan & refund. |
| `POST` | `/api/v1/admin/pembatalan/{id}/approve` | Setujui refund (multipart wajib `bukti_refund` + `keterangan`). |
| `POST` | `/api/v1/admin/pembatalan/{id}/reject` | Tolak refund (wajib `keterangan`). |
| `DELETE` | `/api/v1/admin/pembatalan/{id}` | Hapus record pengajuan. |
| `GET/POST` | `/api/v1/admin/members` | List member (urut `pending` dulu) / tambah member manual oleh admin. |
| `POST` | `/api/v1/admin/members/{id}/validate` | Aktivasi member `pending` → `aktif`. |
| `POST` | `/api/v1/admin/members/{id}/reject` | Tolak member `pending` → `ditolak` (body: `alasan_penolakan`) & lepas slot jadwal terkait. |
| `GET/POST` | `/api/v1/admin/member-jadwals` | List / tambah jadwal member mingguan (transaction + locking). |
| `GET/POST` | `/api/v1/admin/produk` | List / tambah produk. |
| `PUT/DELETE` | `/api/v1/admin/produk/{id}` | Update / hapus produk. |
| `GET` | `/api/v1/admin/keuangan` | Rekap keuangan (filter tanggal & jenis) + total. |
| `PUT` | `/api/v1/admin/keuangan/{id}` | Edit transaksi keuangan + catat `updated_by`. |
| `GET/POST` | `/api/v1/admin/pengeluaran` | List / tambah pengeluaran (otomatis sinkron `keuangans`). |
| `PUT/DELETE` | `/api/v1/admin/pengeluaran/{id}` | Edit / hapus pengeluaran (otomatis sinkron `keuangans`). |
| `GET/DELETE` | `/api/v1/admin/saran` & `/api/v1/admin/saran/{id}` | List / detail / hapus saran. |
| `GET/DELETE` | `/api/v1/admin/users` & `/api/v1/admin/users/{id}` | List pengguna + ringkasan / hapus pengguna. |
| `GET/POST/PUT/DELETE` | `/api/v1/admin/admins` & `/api/v1/admin/admins/{id}` | CRUD akun admin. |
| `GET/PUT` | `/api/v1/admin/settings/web-config` | Lihat / ubah `web_config`. |
| `GET/POST/PUT/DELETE` | `/api/v1/admin/settings/fasilitas` | CRUD fasilitas. |
| `GET/POST/PUT/DELETE` | `/api/v1/admin/settings/faq` | CRUD FAQ. |

#### H. Tugas Terjadwal Otomatis (`F-SYS-01`)
Dijalankan via Laravel Scheduler (`routes/console.php`), bukan HTTP endpoint:
- `bookings:release-expired` — Melepas slot `hold` reguler & member yang sudah melewati `expired_at`.
- `bookings:complete-past` — Mengubah booking `disetujui` yang waktu mainnya sudah lewat menjadi `selesai`.
- `members:deactivate-expired` — Menonaktifkan paket member yang melewati `tanggal_berakhir`, menonaktifkan `member_jadwals`, dan mengembalikan role `member` → `user`.
- `schedules:sync` — Menjalankan `ScheduleSyncService` agar jadwal harian ke depan selalu tersedia.

### 4.3 Contoh Request & Response Utama

**1. Checkout Booking Reguler (`POST /api/v1/bookings/checkout`)**  
*(Perhatikan: client HANYA mengirim ID slot & tanggal, TANPA harga!)*
```json
// Request
{
  "items": [
    { "lapangan_id": 1, "tanggal": "2026-12-25", "jadwal_waktu_id": 12 },
    { "lapangan_id": 1, "tanggal": "2026-12-25", "jadwal_waktu_id": 13 }
  ]
}
```
```json
// Response 201 Created
{
  "message": "Slot berhasil diamankan selama 7 menit.",
  "data": {
    "bookings": [
      {
        "id": 101,
        "kode_booking": "RGLR-20261225-0101",
        "lapangan_id": 1,
        "nama_lapangan": "Lapangan 1 (Vinyl)",
        "tanggal": "2026-12-25",
        "total_amount": 80000,
        "status": "hold",
        "expired_at": "2026-12-22T14:07:00+07:00",
        "slots": [
          { "jadwal_waktu_id": 12, "jam": "19:00 - 20:00", "harga": 40000 },
          { "jadwal_waktu_id": 13, "jam": "20:00 - 21:00", "harga": 40000 }
        ]
      }
    ],
    "grand_total_sewa": 80000,
    "expired_at": "2026-12-22T14:07:00+07:00"
  }
}
```

**2. Submit Pembayaran Hold (`POST /api/v1/bookings/hold/payment`)**  
`Content-Type: multipart/form-data`
```text
booking_ids[0]=101
produk_ids[0]=3
metode_pembayaran=qris
payment_type=dp
bukti_pembayaran=(file PNG/JPG/PDF)
```
```json
// Response 200 OK
{
  "message": "Pembayaran berhasil dikirim! Menunggu verifikasi Admin.",
  "data": {
    "booking_ids": [101],
    "total_sewa": 80000,
    "total_produk": 15000,
    "grand_total": 95000,
    "payment_type": "dp",
    "amount_submitted": 47500,
    "remaining_estimate": 47500,
    "payment_status": "menunggu_verifikasi"
  }
}
```
*(DP booking reguler telah diputuskan **50%**, hold reguler **7 menit**, hold member **10 menit**, batas reschedule & batal reguler sama-sama **5 jam**).*

**3. Validasi Pembayaran Admin (`POST /api/v1/admin/pembayaran/55/validate`)**
```json
// Request
{ "aksi": "valid" }
```
```json
// Response 200 OK
{
  "message": "Pembayaran valid dan tercatat di laporan keuangan.",
  "data": {
    "pembayaran_id": 55,
    "status_verifikasi": "valid",
    "booking_id": 101,
    "booking_status": "belum_lunas",
    "payment_status": "dp_bayar",
    "dp_amount": 47500,
    "remaining_amount": 47500
  }
}
```

**4. Pengajuan Pembatalan & Refund (`POST /api/v1/me/bookings/sessions/210/cancel-request`)**
```json
// Request
{
  "bank_ewallet": "BCA",
  "nomor_rekening": "1234567890",
  "atas_nama": "Budi Santoso"
}
```
```json
// Response 201 Created
{
  "message": "Pengajuan pembatalan berhasil dikirim.",
  "data": {
    "id": 18,
    "status": "pending",
    "jumlah_refund": 20000,
    "tanggal_main": "2026-12-25",
    "jam_main": "19:00 - 20:00"
  }
}
```

---

## 5. Matriks Hak Akses (RBAC)

| Modul / Aksi | Guest | User | Member | Admin |
|---|:---:|:---:|:---:|:---:|
| Lihat Landing Page, Lapangan, Fasilitas, FAQ, Testimoni | Ya | Ya | Ya | Ya |
| Lihat Ketersediaan Slot Jadwal | Ya | Ya | Ya | Ya |
| Kirim Saran & Masukan | Tidak | Ya | Ya | Ya |
| Dashboard User & Edit Profil Sendiri | Tidak | Ya | Ya | Ya |
| Booking Reguler, Keranjang, Checkout & Bayar | Tidak | Ya | Ya | *(via Walk-in)* |
| Daftar Paket Membership Baru | Tidak | Ya | Hanya jika tidak aktif/pending | *(via Tambah Member)* |
| Riwayat, QR Code, Reschedule & Refund Milik Sendiri | Tidak | Ya | Ya | — |
| Reschedule Jadwal Member Milik Sendiri | Tidak | Tidak | Ya (maks 3x) | *(via Jadwal Member)* |
| Akses File Bukti Bayar / Refund Milik Sendiri | Tidak | Ya | Ya | Ya (semua) |
| Seluruh Fitur Panel Admin (`/api/v1/admin/*`) | Tidak | Tidak | Tidak | Ya |

---

## 6. Struktur Folder Monorepo

```text
BookLapanganBaru/
├── AGENTS.md                        # Ringkasan instruksi untuk AI agent
├── README.md                        # Gambaran umum proyek & tautan dokumen
├── .gitignore                       # Abaikan vendor, node_modules, .env, .next
├── docs/
│   ├── PRD.md
│   ├── DESIGN.md
│   ├── WORKFLOW.md
│   ├── TODO.md
│   └── AGENT.md
├── backend/                         # Laravel 13 REST API (punya .env & vendor sendiri)
│   ├── app/
│   │   ├── Console/Commands/        # ReleaseExpiredHolds, CompletePastBookings, DeactivateExpiredMembers, SyncSchedules (F-SYS-01)
│   │   ├── Http/
│   │   │   ├── Controllers/Api/V1/
│   │   │   │   ├── Auth/
│   │   │   │   ├── Public/
│   │   │   │   ├── User/
│   │   │   │   └── Admin/
│   │   │   ├── Middleware/          # EnsureUserRole (admin/member/user)
│   │   │   ├── Requests/            # Form Request validation per aksi
│   │   │   └── Resources/           # API Resource formatter JSON
│   │   ├── Models/                  # Eloquent models
│   │   ├── Policies/                # BookingPolicy, MemberPolicy, FileAccessPolicy
│   │   └── Services/                # BookingService, PricingService, MemberService, ScheduleSyncService, KeuanganService, RefundService
│   ├── database/
│   │   ├── migrations/
│   │   ├── factories/
│   │   └── seeders/                 # Admin, Lapangan, JamOperasional, WebConfig, Fasilitas, Faq
│   ├── routes/
│   │   ├── api.php                  # Semua endpoint /api/v1
│   │   └── console.php              # Jadwal Laravel Scheduler
│   ├── storage/app/private/         # bukti_pembayaran/ & bukti_refund/
│   ├── tests/Feature/               # Tes API, auth, double booking, harga backend
│   └── .env.example
└── frontend/                        # Next.js 16.5.3 App Router (punya .env.local & node_modules sendiri)
    ├── src/
    │   ├── app/
    │   │   ├── (public)/            # Landing page, lapangan/booking, member, kontak
    │   │   ├── (auth)/              # login, register, lupa-password, reset-password (verifikasi-email diarahkan ke login)
    │   │   ├── (user)/              # dashboard, checkout (produk-tambahan, pembayaran), riwayat
    │   │   └── admin/               # panel admin lengkap
    │   ├── components/
    │   │   ├── ui/                  # Komponen shadcn/ui
    │   │   ├── layout/              # Navbar, Footer, CartDrawer, AdminSidebar
    │   │   ├── booking/             # SlotGrid, CountdownTimer, PaymentMethodCard
    │   │   ├── member/              # PackageCard, MemberWizardSteps
    │   │   └── charts/              # Recharts wrapper
    │   ├── lib/
    │   │   ├── api.ts               # Wrapper fetch + CSRF Sanctum + error parser
    │   │   ├── format.ts            # formatRupiah, formatTanggalIndo
    │   │   └── validators/          # Skema Zod
    │   ├── stores/                  # State ringan keranjang (localStorage/Context tanpa harga final)
    │   └── types/                   # TypeScript interfaces yang cermin API Resource Laravel
    └── .env.example
```

---

## 7. Daftar Halaman Frontend (Next.js App Router)

| Route Next.js | Pengganti File Lama | Akses | Fitur PRD |
|---|---|---|---|
| `/` | `index.php` | Publik | `F-PUB-01` |
| `/lapangan` | `BookingPengguna/booking.php` | Publik | `F-BKG-01`, `F-BKG-02` |
| `/kontak` | `kontak.php` | Publik (submit: Auth) | `F-PUB-02` |
| `/member` | `member/member.php` | Publik (wizard: Auth) | `F-MBR-01` |
| `/login` | `auth/login.php` | Guest | `F-AUTH-02` |
| `/register` | `auth/register.php` | Guest | `F-AUTH-01` |
| `/verifikasi-email` | `auth/verify.php`, `auth/resend.php` | Guest | `F-AUTH-01` |
| `/lupa-password` | `auth/forgot.php` | Guest | `F-AUTH-03` |
| `/reset-password` | `auth/reset_password.php` | Guest | `F-AUTH-03` |
| `/dashboard` | `DashPengguna.php` | User/Member | `F-USR-01`, `F-USR-02` |
| `/checkout/produk-tambahan` | `BookingPengguna/produk_tambahan.php` | User/Member | `F-BKG-03`, `F-BKG-04` |
| `/checkout/pembayaran` | `BookingPengguna/payment.php`, `verifikasi_payment.php` | User/Member | `F-BKG-05` |
| `/riwayat` | `riwayat/riwayat.php` | User/Member | `F-RWY-01`–`04` |
| `/admin` | `admin/dashboard.php` | Admin | `F-ADM-01` |
| `/admin/lapangan` | `admin/lapangan*.php` | Admin | `F-ADM-02` |
| `/admin/jam-operasional` | `admin/jam_operasional.php` | Admin | `F-ADM-03` |
| `/admin/jadwal` | `admin/jadwal_waktu.php`, `jadwal_harian.php`, `jadwal_view.php`, `jadwal_singkronisasi.php` | Admin | `F-ADM-03` |
| `/admin/booking` | `admin/booking.php` | Admin | `F-ADM-04` |
| `/admin/booking/[id]` | `admin/booking_detail.php`, `booking_edit.php` | Admin | `F-ADM-04` |
| `/admin/booking/[id]/invoice` | `admin/invoice_booking.php` | Admin | `F-ADM-04` |
| `/admin/pembayaran` | `admin/pembayaran.php` | Admin | `F-ADM-05` |
| `/admin/pembatalan` | `admin/pembatalan_booking.php` | Admin | `F-ADM-06` |
| `/admin/member` | `admin/member.php` | Admin | `F-ADM-07` |
| `/admin/member/jadwal` | `admin/member_jadwal.php` | Admin | `F-ADM-07` |
| `/admin/produk` | `admin/produk.php` | Admin | `F-ADM-08` |
| `/admin/keuangan` | `admin/keuangan.php`, `keuangan_edit.php` | Admin | `F-ADM-09` |
| `/admin/pengeluaran` | `admin/pengeluaran*.php` | Admin | `F-ADM-09` |
| `/admin/saran` | `admin/saran.php` | Admin | `F-ADM-10` |
| `/admin/pengguna` | `admin/users.php` | Admin | `F-ADM-11` |
| `/admin/admin` | `admin/admin*.php` | Admin | `F-ADM-11` |
| `/admin/pengaturan` | `admin/pengaturan.php` | Admin | `F-ADM-12` |

---

## 8. Sistem Desain Visual (Warna, Font & Komponen UI)

> **Keputusan Pemilik Proyek (Wajib Dipertahankan):** Tema utama website wajib **biru dan putih** sesuai proyek lama (`#0b63d6` / `#094ea8` / `#e7f0ff` / `#ffffff` / `#f6f8fb`), dan **gold/amber** (`#facc15` / `#d97706`) khusus untuk elemen **Member/VIP**.

Mengikuti gaya tampilan proyek lama (`assets/css/index.css`, `include_user/header.php`, `member/member.php`, `DashPengguna.php`, `includes/sidebar.php`) namun dirapikan menjadi *design tokens* Tailwind + shadcn/ui yang konsisten.

### 8.1 Palet Warna

| Token | Hex | Kegunaan | Sumber Proyek Lama |
|---|---|---|---|
| `primary` | `#0b63d6` | Tombol utama, link aktif, hero gradient start, brand | `index.css`, `header.php` |
| `primary-dark` | `#094ea8` | Hover tombol utama, hero gradient end | `index.css`, `header.php` |
| `primary-light` | `#e7f0ff` | Background badge/hover lembut, highlight kartu | `header.php`, `dashboard.php` |
| `surface-bg` | `#f6f8fb` | Background halaman utama | `index.css`, `header.php` |
| `card-bg` | `#ffffff` | Kartu konten, navbar, dialog | `index.php`, `header.php` |
| `text-main` | `#0f172a` (`slate-900`) | Judul utama & teks penting | `header.php`, `index.php` |
| `text-muted` | `#64748b` (`slate-500`) | Subjudul, label, metadata | `index.php` |
| `vip-amber` | `#d97706` (`amber-600`) | Aksen utama halaman Member/VIP, badge mahkota | `member.php`, `DashPengguna.php` |
| `vip-gold` | `#facc15` (`yellow-400`) | Highlight teks hero, bintang rating, tombol CTA gelap | `index.php`, `member.php` |
| `accent-orange` | `#ff6b00` | Aksen CTA sekunder & tombol Ubah Jadwal | `index.css`, `riwayat.js` |
| `success` | `#16a34a` (`green-600`) | Harga slot tersedia, status `Lunas` / `Aktif` / `Disetujui` | `header.php`, `riwayat.php` |
| `warning` | `#eab308` (`yellow-500`) | Status `Menunggu Verifikasi` / `Pending` | `riwayat.php` |
| `danger` | `#dc2626` (`red-600`) | Status `Dibatalkan` / `Ditolak`, timer < 60 detik, hapus | `payment.php`, `riwayat.php` |
| `admin-sidebar` | `#0e5c91` → `#1874ad` | Gradasi biru sidebar panel admin | `includes/sidebar.php`, `admin/*.php` |

### 8.2 Tipografi

Diambil langsung dari `index.php` dan `header.php` (dimuat via `next/font/google`):
- **Body / UI:** `Inter` (`300`, `400`, `500`, `600`, `700`).
- **Heading / Display:** `Poppins` (`600`, `700`, `800`).
- **Timer / Kode Booking / Rekening:** `font-mono`.

### 8.3 Komponen UI Utama (shadcn/ui)

- **Navigasi & Layout:** Sticky header glassmorphism (`bg-white/80 backdrop-blur-md`, `z-100`), `Sheet` (`z-200`/`210`) untuk keranjang & menu mobile, Sidebar biru collapsible untuk Admin.
- **Kartu & Data:** `Card` (`rounded-2xl` / `rounded-3xl` shadow lembut), `Badge` status pill, `Table` + pagination + search filter untuk halaman admin, `Tabs` (Reguler vs Membership di Riwayat), `Skeleton` shimmer murni GPU (`transform`).
- **Interaksi & Form:** `Dialog` / `AlertDialog` (`z-300`), `DropdownMenu` / `Select` (`z-350`), `Form` (React Hook Form + Zod), `Sonner` toast (`z-500`).
- **Komponen Khusus Domain:** `SlotCard` (tersedia / dipilih / dipesan / lewat), `HoldCountdownBadge` (berubah merah & berkedip saat < 60 detik), `PaymentInstructionCard` (QRIS / rekening + tombol salin), `MemberWizardStepper` (4 langkah), `QrTicketModal`.

### 8.4 Kontrak Layout, Viewport, Z-Index & Animasi

- **Landing Asimetris:** Seksi publik memakai grid asimetris 12 kolom (`7/5` bento zig-zag pada daftar lapangan, paket Member VIP vs Reguler, fasilitas, dan testimoni/FAQ) agar terhindar dari tampilan 3 kolom seragam dan otomatis collapse ke 1 kolom di `< 768px` tanpa horizontal overflow (`overflow-x: clip`).
- **Viewport Mobile-Safe:** Halaman full-height menggunakan `min-h-[100dvh]` (bukan `100vh` / `h-screen`) serta batas lebar bacaan `max-w-[72ch]`. Khusus halaman auth (`AuthShell`), pada desktop (`>= 1024px`) tinggi dikunci `h-[100dvh]` + `overflow-hidden` dan spacing form dirapatkan sehingga halaman login/register pas satu layar tanpa scroll; pada mobile tetap dapat di-scroll.
- **Kontrak Z-Index:** `base (0)` / `sticky-nav (100)` / `overlay (200–210)` / `modal (300–350)` / `toast (500)`.
- **Performa Animasi:** Transisi spring (`stiffness: 120`, `damping: 20`), stagger list `120ms`, dan hover lift hanya menganimasikan `transform` & `opacity` tanpa memicu layout reflow.

---

## 9. Keputusan Final & Usulan

Seluruh keputusan final (termasuk DP 50%, batas 5 jam, hold 7/10 menit, jam operasional default Senin–Sabtu `07:00–23:00` & Minggu `08:00–22:00`, tanpa banner disclaimer, reschedule member dalam masa aktif tanpa refund, tabel `booking_produks`, sinkronisasi `pengeluarans`→`keuangans`, dan tombol tolak member) mengikuti [PRD.md Bagian 9 dan 10](./PRD.md#9-usulan-fitur--perbaikan-baru-di-luar-proyek-lama). Tidak ada pertanyaan terbuka yang tersisa.
