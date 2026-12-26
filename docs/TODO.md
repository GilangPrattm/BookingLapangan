# TODO Checklist Pembangunan

**Proyek:** BookLapanganBaru  
**Dokumen Acuan:** [PRD.md](./PRD.md), [DESIGN.md](./DESIGN.md), [WORKFLOW.md](./WORKFLOW.md)

> [!IMPORTANT]
> **Status:** Semua Pertanyaan Terbuka di [PRD.md Bagian 10](./PRD.md#10-keputusan--pertanyaan-terbuka) sudah terjawab dan final. Mulai dari **Tahap 1** setelah pemilik proyek memberi aba-aba eksekusi.

---

## Tahap 1: Setup & Fondasi

| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-SET-01` | Inisialisasi Git monorepo di root `BookLapanganBaru` & buat `.gitignore` (abaikan `vendor/`, `node_modules/`, `.env`, `.env.local`, `.next/`, file upload privat). | — | `git status` bersih tanpa file rahasia/dependency. |
| [x] | `T-SET-02` | Buat project Laravel 13 di `backend/`, buat database baru di MySQL Laragon, siapkan `.env` & `.env.example` (timezone `Asia/Jakarta`). | — | `php artisan --version` menampilkan Laravel 13.x dan `php artisan migrate:status` terhubung ke DB baru. |
| [x] | `T-SET-03` | Install & konfigurasi Laravel Sanctum mode SPA cookie + CORS (`supports_credentials = true`, `stateful_domains`). | `F-AUTH-02` | `GET http://localhost:8000/sanctum/csrf-cookie` mengembalikan HTTP `204` dan header `Set-Cookie: XSRF-TOKEN=...`. |
| [x] | `T-SET-04` | Buat project Next.js 16 (minimal `16.5.3`) App Router + TypeScript + Tailwind CSS di `frontend/`, siapkan `.env.example` & `.env.local`. | — | `npm run dev` berjalan di `http://localhost:3000` dan `package.json` mencatat `next >= 16.5.3`. |
| [x] | `T-SET-05` | Pasang shadcn/ui, Lucide Icons, TanStack Query, React Hook Form, Zod, dan Recharts di `frontend/`. Konfigurasi font `Inter` + `Poppins` dan token warna dari `DESIGN.md`. | `F-PUB-01` | `npm run build` lulus tanpa error dan tombol/tema primary `#0b63d6` tampil sesuai token. |

---

## Tahap 2: Backend (Laravel 13 REST API)

### 2.1 Database, Model & Seeder
| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-BE-01` | Buat migrations lengkap sesuai ERD `DESIGN.md` (termasuk tabel baru `booking_produks`, `detail_bookings.status`, `keuangans.pengeluaran_id`, `members.alasan_penolakan`, `UNIQUE` key `jadwal_details`/`jadwal_harians`/`jadwal_waktus`/`users.username`, fix `members.status` tambah `pending`/`ditolak`, nullable `history_ubah_jadwals.detail_booking_id`, `web_configs.min_dp_persen` default `50`, tanpa trigger SQL `keuangan`). | Semua | `php artisan migrate:fresh` berjalan sukses tanpa error FK/index. |
| [x] | `T-BE-02` | Buat Eloquent Models lengkap dengan relasi, casts, dan fillable yang aman (tanpa mass assignment kolom sensitif seperti `role` dari form publik). | Semua | Uji relasi utama lewat `php artisan tinker` atau unit test. |
| [x] | `T-BE-03` | Buat Seeders awal (`AdminSeeder` berbasis env, `JamOperasionalSeeder` Sen–Sab `07:00–23:00` & Min `08:00–22:00`, `LapanganSeeder`, `WebConfigSeeder` DP `50%`, `FasilitasSeeder`, `FaqSeeder`, `ProdukSeeder`) + sinkronisasi jadwal awal. | `F-PUB-01`, `F-ADM-02`, `F-ADM-03`, `F-ADM-08`, `F-ADM-12` | `php artisan migrate:fresh --seed` mengisi semua tabel master dengan idempotent (aman dijalankan ulang). |

### 2.2 Autentikasi, Middleware & Helper API
| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-BE-04` | Buat format envelope response JSON standar, middleware `EnsureUserRole`, dan throttle rate limiter auth (login 5/menit per identifier+IP & 15/menit per IP, register 3/menit, availability 20/menit, reset 3/menit). | `F-AUTH-02` | Endpoint admin mengembalikan `401` jika belum login dan `403` jika role `user`/`member`; percobaan melebihi batas mengembalikan `429`. |
| [x] | `T-BE-05` | Implementasi `POST /auth/register` (nama, username, email, no HP Indonesia wajib dengan prefix `+62`, password; tanpa verifikasi email), `GET /auth/check-availability`; akun langsung aktif dan otomatis login. | `F-AUTH-01` | Feature test register langsung `is_verified=true` & terautentikasi tanpa mengirim email; no HP input `0812...`/`812...`/`+62 812...` dinormalkan ke `+628...`; tolak no HP kosong/tidak valid; tolak duplikat username; rate limit register. |
| [x] | `T-BE-06` | Implementasi `POST /auth/login` (email/username case-sensitive), `POST /auth/logout`, `GET /auth/me`, `SESSION_LIFETIME=45`. | `F-AUTH-02` | Login sukses mengembalikan cookie sesi; akun `nonaktif` ditolak `403`; logout membatalkan sesi; sesi idle habis setelah 45 menit. |
| [x] | `T-BE-07` | Implementasi `POST /auth/forgot-password` & `POST /auth/reset-password` memakai `password_reset_tokens` (berlaku 10 menit). | `F-AUTH-03` | Token valid berhasil ganti password dan langsung hangus; token expired ditolak. |

### 2.3 Endpoint Publik & Profil Pengguna
| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-BE-08` | Implementasi endpoint publik: `/public/home`, `/lapangan`, `/lapangan/{id}`, `/produk`, `/testimoni`, `/faq`. | `F-PUB-01`, `F-PUB-02`, `F-BKG-04` | Response JSON menampilkan hanya data `aktif`; testimoni anonim berlabel `Pengguna`. |
| [x] | `T-BE-09` | Implementasi `POST /saran` (wajib login, rating 1–5, kategori valid). | `F-PUB-02` | Guest ditolak `401`; user login berhasil menyimpan saran. |
| [x] | `T-BE-10` | Implementasi `GET /me/dashboard`, `PUT /me/profile`, `POST /me/profile/photo` (validasi MIME & max 2MB, email read-only). | `F-USR-01`, `F-USR-02` | Kirim field `email` baru di `PUT /me/profile` tidak mengubah email DB; file non-gambar ditolak `422`. |

### 2.4 Booking Reguler & Pembayaran
| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-BE-11` | Implementasi `GET /lapangan/{id}/slots?tanggal=&mode=` (aturan H+7 untuk reguler, cek status hari, slot lewat, `dibooking`, & `hold` aktif). | `F-BKG-01` | Tanggal lampau / >H+7 (reguler) mengembalikan status yang tepat; hold expired dianggap `tersedia`. |
| [x] | `T-BE-12` | Buat `PricingService` & `BookingService::checkout()` dengan `DB::transaction()` + `lockForUpdate()`, pengelompokan booking per lapangan, dan perhitungan total dari DB. | `F-BKG-02`, `F-BKG-03` | Kirim `harga` palsu dari client diabaikan; tes konflik 2 request slot sama mengembalikan `409` pada request kedua. |
| [x] | `T-BE-13` | Implementasi `GET /bookings/active-hold`, `POST /bookings/hold/cancel` (cek ownership + status `hold`), dan `POST /bookings/hold/payment` (simpan produk ke `booking_produks`, harga dari DB, DP **50%** / lunas server-side, hold **7 menit**, validasi upload file ke disk privat). | `F-BKG-03`, `F-BKG-04`, `F-BKG-05` | User lain tidak bisa cancel/bayar hold milik user A; file `.php` ditolak `422`; `booking_produks` terisi & nominal bayar cocok DB. |

### 2.5 Membership
| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-BE-14` | Implementasi `MemberService`: `GET /members/status`, `POST /members/slots/hold` (locking + hold **10 menit** + validasi 1 slot/minggu ISO, boleh lintas bulan), `unhold`, `reset`, dan `POST /members` (validasi kuota 4/8/12, total dari `harga_per_jam_member`, upload bukti privat, status `pending`). | `F-MBR-01` | User dengan member `pending`/`aktif` ditolak mendaftar lagi; 2 slot dalam 1 minggu ISO ditolak `422`; lintas bulan untuk paket 2/3 bulan diterima; `total_bayar` dari client diabaikan. |

### 2.6 Riwayat, Reschedule, Refund & File Privat
| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-BE-15` | Implementasi `GET /me/bookings`, `GET /me/bookings/{id}` (Policy ownership) & `GET /files/{type}/{filename}` (khusus owner atau admin). | `F-RWY-01` | User A mendapat `403` saat mengakses detail atau bukti bayar/refund milik User B. |
| [x] | `T-BE-16` | Implementasi `POST /me/bookings/sessions/{detailId}/reschedule` (transaction + `lockForUpdate`, batas **5 jam**, kuota 1x, catat history). | `F-RWY-02` | Reschedule kedua pada sesi yang sama atau <5 jam ditolak; slot lama kembali `tersedia` & slot baru `dibooking`. |
| [x] | `T-BE-17` | Implementasi `RefundService` & `POST /me/bookings/sessions/{detailId}/cancel-request` (pembatalan **per sesi**, batas **5 jam**, hitung refund di backend, cegah duplikasi, lepas slot sesi tersebut saja; booking induk `dibatalkan` hanya bila semua sesi batal). | `F-RWY-03` | Nilai refund sesuai aturan proporsional DP 50% / harga sesi lunas; sesi lain di booking yang sama tetap aktif; request ulang ditolak `422`/`409`. |
| [x] | `T-BE-18` | Implementasi `GET /me/members`, `GET /me/members/{id}`, & `POST /me/members/sessions/{memberJadwalId}/reschedule` (kuota 3x, **wajib dalam masa aktif paket**, tanpa refund, transaction + locking). | `F-RWY-04` | Reschedule ke-4 atau tanggal di luar masa aktif ditolak; `history_ubah_jadwals` tersimpan dengan `detail_booking_id = NULL`. |

### 2.7 Panel Admin & Scheduler
| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-BE-19` | Implementasi `GET /admin/dashboard` (agregasi SQL & notifikasi pending). | `F-ADM-01` | Data KPI, chart bulanan, status pie, & badge notif akurat sesuai isi DB. |
| [x] | `T-BE-20` | Implementasi CRUD `/admin/lapangan` (upload foto aman) & `/admin/produk`. | `F-ADM-02`, `F-ADM-08` | Tambah, edit, ubah status, dan hapus lapangan/produk berfungsi; upload non-gambar ditolak. |
| [x] | `T-BE-21` | Implementasi `/admin/jam-operasional`, `/admin/jadwal/*`, `ScheduleSyncService` (batch 150 hari + `log_sinkronisasis`), dan `PATCH /admin/jadwal/slots/{id}/status`. | `F-ADM-03` | Menjalankan sinkronisasi 2x tidak membuat duplikat slot; log tercatat. |
| [x] | `T-BE-22` | Implementasi `/admin/bookings`, `/admin/bookings/walk-in` (slot berurutan, transaction + locking, produk qty, otomatis pembayaran tunai & keuangan), reschedule admin, dan `/invoice`. | `F-ADM-04` | Slot tidak berurutan ditolak `422`; booking walk-in langsung tercatat `disetujui`/`lunas` + 1 entri `keuangans`. |
| [x] | `T-BE-23` | Implementasi `KeuanganService` + `/admin/pembayaran`, `POST /validate` (`valid`/`tolak`), dan `POST /bookings/{id}/settle` (pelunasan tunai). | `F-ADM-05` | Validasi pembayaran sama 2x ditolak; hanya **1** entri masuk ke `keuangans` per pembayaran. |
| [x] | `T-BE-24` | Implementasi `/admin/pembatalan` (`list`, `approve` wajib bukti refund, `reject` wajib alasan, `delete`). | `F-ADM-06` | Approve tanpa file ditolak; reject tanpa alasan ditolak; `processed_by` terisi ID admin. |
| [x] | `T-BE-25` | Implementasi `/admin/members` (`list`, `store` manual, `validate` pending → aktif + role member + keuangan, **`reject` pending → ditolak + alasan + lepas slot**) & `/admin/member-jadwals` (validasi masa aktif & 1x/minggu + locking). | `F-ADM-07` | Validasi mengaktifkan member + 1 entri `keuangans`; reject menandai `ditolak` & melepas slot ke `tersedia`. |
| [x] | `T-BE-26` | Implementasi `/admin/keuangan` (filter, edit + audit `updated_by`), `/admin/pengeluaran` (CRUD + audit + **auto-sync ke `keuangans`** dalam transaksi), `/admin/saran`, `/admin/users`, `/admin/admins`, dan `/admin/settings/*`. | `F-ADM-09`, `F-ADM-10`, `F-ADM-11`, `F-ADM-12` | Tambah/edit/hapus pengeluaran ikut mengubah baris `keuangans`; endpoint menolak non-admin (`403`); admin tidak bisa menghapus dirinya sendiri. |
| [x] | `T-BE-27` | Buat Artisan Commands (`bookings:release-expired`, `bookings:complete-past`, `members:deactivate-expired`, `schedules:sync`) dan jadwalkan di `routes/console.php`. | `F-SYS-01` | Menjalankan masing-masing command via `php artisan ...` berhasil memperbarui status sesuai aturan dan aman dijalankan ulang. |

---

## Tahap 3: Frontend (Next.js 16.5.3 App Router)

### 3.1 Fondasi UI & Auth
| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-FE-01` | Buat `lib/api.ts` (fetch wrapper Sanctum CSRF + `credentials: 'include'` + error handler), `lib/format.ts` (`formatRupiah`, `formatTanggalIndo`), TypeScript types, dan provider TanStack Query + Sonner Toaster. | Semua | Request API otomatis membawa `X-XSRF-TOKEN` dan menampilkan pesan error yang ramah pengguna. |
| [x] | `T-FE-02` | Bangun layout publik (`Navbar` glassmorphism, `CartDrawer` Sheet, `Footer` jam operasional) dan `AdminSidebar` biru gradasi + dropdown notifikasi. | `F-PUB-01`, `F-ADM-01` | Responsif di 375px & 1280px; menu aktif ter-highlight; badge keranjang sinkron desktop/mobile. |
| [x] | `T-FE-03` | Bangun halaman `/login`, `/register` (langsung aktif & auto-login, field no HP dengan prefix tetap `+62`), `/lupa-password`, `/reset-password` dengan React Hook Form + Zod, plus idle logout otomatis 45 menit. Tampilan desktop pas satu layar tanpa scroll. | `F-AUTH-01`, `F-AUTH-02`, `F-AUTH-03` | Validasi form + cek username real-time tampil; nomor HP Indonesia tervalidasi dan tampil dengan prefix `+62`; register langsung masuk dashboard; redirect otomatis sesuai role; tidak ada aktivitas 45 menit → logout otomatis; halaman auth desktop tidak menghasilkan scrollbar. |

### 3.2 Halaman Publik, User, Booking & Member
| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-FE-04` | Bangun Landing Page `/` (hero + statistik dinamis, kartu lapangan, penawaran Member vs Reguler, fasilitas, testimoni, FAQ accordion). | `F-PUB-01` | Semua section tampil rapi sesuai desain biru–putih + aksen kuning di `DESIGN.md`. |
| [x] | `T-FE-05` | Bangun halaman `/kontak` (form saran terkunci bagi guest, rating bintang interaktif, opsi anonim, daftar testimoni & FAQ). | `F-PUB-02` | Submit saran berhasil tampil toast sukses; guest diarahkan ke `/login`. |
| [x] | `T-FE-06` | Bangun halaman `/lapangan` (pilih lapangan & tanggal maks H+7, `SlotCard` grid, modal pilihan Masuk Keranjang / Langsung Checkout, integrasi `CartDrawer`). | `F-BKG-01`, `F-BKG-02` | Klik slot menambah ke keranjang / checkout; slot lewat & terpesan nonaktif. |
| [x] | `T-FE-07` | Bangun `/checkout/produk-tambahan` dan `/checkout/pembayaran` (timer countdown merah <60 detik, peringatan keluar/batal, pilih metode & DP/lunas, salin rekening, upload bukti + preview). | `F-BKG-03`, `F-BKG-04`, `F-BKG-05` | Refresh halaman mempertahankan hold dari `GET /bookings/active-hold`; timer habis mengarahkan balik ke `/lapangan`. |
| [x] | `T-FE-08` | Bangun halaman `/member` (hero VIP amber/emas + wizard 4 langkah: paket, pilih bulan/tanggal/slot + keranjang slot, review & metode, upload bukti transfer). | `F-MBR-01` | Blokir otomatis jika status member `pending`/`aktif`; menampilkan total dari perhitungan backend/estimasi preview. |
| [x] | `T-FE-09` | Bangun halaman `/dashboard` (welcome card, banner member VIP, 4 KPI card, grafik aktivitas Recharts, jadwal reguler berikutnya, lapangan favorit, modal Edit Profil + preview foto). | `F-USR-01`, `F-USR-02` | Grafik & KPI tampil dari API; edit profil memperbarui header & foto langsung. |
| [x] | `T-FE-10` | Bangun halaman `/riwayat` (tab Booking Reguler & Membership, badge status, modal Detail + QR Code Check-in/Member + bukti refund, modal Ubah Jadwal, modal Pengajuan Refund). | `F-RWY-01`–`04` | QR Code ter-render tajam; form reschedule & refund menampilkan error jelas jika ditolak backend. |

### 3.3 Panel Admin
| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-FE-11` | Bangun `/admin` dashboard (KPI cards, chart booking bulanan, pie status booking, chart keuangan bulanan). | `F-ADM-01` | Hanya bisa diakses admin (redirect bila bukan admin); grafik tampil tanpa overflow. |
| [x] | `T-FE-12` | Bangun `/admin/lapangan`, `/admin/jam-operasional`, dan `/admin/jadwal` (waktu, harian, matrix slot toggle, tombol sinkronisasi + tabel log). | `F-ADM-02`, `F-ADM-03` | CRUD lapangan, ubah jam operasional, toggle slot manual, dan sync jadwal berjalan mulus. |
| [x] | `T-FE-13` | Bangun `/admin/booking`, form Walk-In, `/admin/booking/[id]` (detail & reschedule), dan `/admin/booking/[id]/invoice` (siap `window.print()`). | `F-ADM-04` | Cetak invoice rapi pada mode print A4 tanpa sidebar/navbar. |
| [x] | `T-FE-14` | Bangun `/admin/pembayaran` (modal preview bukti bayar, tombol Valid/Tolak, Pelunasan tunai) & `/admin/pembatalan` (modal Approve + upload bukti refund, modal Reject + alasan). | `F-ADM-05`, `F-ADM-06` | Preview file privat tampil normal; aksi sukses otomatis me-refresh list & notifikasi sidebar. |
| [x] | `T-FE-15` | Bangun `/admin/member` (urut pending, modal bukti, tombol **Validasi** & **Tolak**, form tambah member manual) & `/admin/member/jadwal`. | `F-ADM-07` | Validasi/tolak member langsung memperbarui badge, status, & daftar. |
| [x] | `T-FE-16` | Bangun `/admin/produk`, `/admin/keuangan`, `/admin/pengeluaran`, `/admin/saran`, `/admin/pengguna`, `/admin/admin`, dan `/admin/pengaturan`. | `F-ADM-08`–`12` | Seluruh tabel mendukung filter/pagination dan konfirmasi `AlertDialog` sebelum hapus. |

---

## Tahap 4: Integrasi End-to-End

| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-INT-01` | Uji alur lengkap Registrasi (langsung aktif & auto-login) → Refresh → Logout → Lupa/Reset Password lintas `localhost:3000` & `localhost:8000`, termasuk auto-logout idle 45 menit. | `F-AUTH-01`–`03` | Sesi Sanctum bertahan saat reload dan benar-benar hilang setelah logout/idle. |
| [x] | `T-INT-02` | Uji alur lengkap Booking Reguler → Keranjang multi-lapangan → Produk Tambahan → Bayar DP → Admin Verifikasi → Cek Keuangan → Admin Pelunasan Offline → Cek Riwayat & QR Code. | `F-BKG-01`–`05`, `F-RWY-01`, `F-ADM-05` | Total di booking, pembayaran, keuangan, dan invoice 100% cocok tanpa entri ganda. |
| [x] | `T-INT-03` | Uji alur lengkap Reschedule Reguler, Pengajuan Refund → Admin Approve (upload bukti) → User lihat bukti refund. | `F-RWY-02`, `F-RWY-03`, `F-ADM-06` | File bukti refund hanya bisa dibuka oleh pemilik booking & admin. |
| [x] | `T-INT-04` | Uji alur lengkap Pendaftaran Member 4 langkah → Admin Validasi → User dapat badge VIP → Reschedule Member (cek log history). | `F-MBR-01`, `F-RWY-04`, `F-ADM-07` | `users.role` berubah `member`, kuota ubah berkurang 3 → 2. |
| [x] | `T-INT-05` | Uji alur Admin Walk-In + Produk + Cetak Invoice + Scheduler (`release-expired`, `complete-past`, `deactivate-expired`). | `F-ADM-04`, `F-SYS-01` | Slot walk-in langsung terkunci; hold lewat waktu otomatis rilis saat scheduler jalan. |

---

## Tahap 5: Testing, Audit & Perapihan

| Status | ID | Tugas | Rujukan PRD | Cara Verifikasi |
|---|---|---|---|---|
| [x] | `T-TST-01` | Tulis & jalankan Feature Test Backend untuk **pencegahan double booking** (checkout, member hold, reschedule, walk-in). | `F-BKG-03`, `F-MBR-01`, `F-RWY-02`, `F-RWY-04`, `F-ADM-04` | `php artisan test --filter=DoubleBooking` lulus 100%. |
| [x] | `T-TST-02` | Tulis & jalankan Feature Test Backend untuk **perhitungan harga & refund server-side** (price tampering test). | `F-BKG-03`–`05`, `F-MBR-01`, `F-RWY-03` | `php artisan test --filter=Pricing` lulus 100%. |
| [x] | `T-TST-03` | Tulis & jalankan Feature Test Backend untuk **otorisasi/RBAC, CSRF, IDOR file privat, dan validasi MIME upload**. | `F-AUTH-02`, `F-USR-02`, `F-ADM-11` | `php artisan test` keseluruhan hijau tanpa skip. |
| [x] | `T-TST-04` | Jalankan `npm run lint`, `npx tsc --noEmit`, dan `npm run build` di `frontend/`. | Semua | Seluruh perintah selesai exit code `0`. |
| [x] | `T-TST-05` | Uji responsivitas manual (mobile 375px, tablet 768px, desktop 1280px) dan periksa console browser + `laravel.log` bebas error. | Semua | Tidak ada horizontal overflow, error 404 aset, atau unhandled exception. |
| [x] | `T-TST-06` | Perbarui `README.md` dengan panduan instalasi & kredensial demo aman (tanpa rahasia nyata). | — | Developer baru bisa menjalankan backend + frontend hanya dengan mengikuti README. |
