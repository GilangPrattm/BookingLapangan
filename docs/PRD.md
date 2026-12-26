# Product Requirements Document (PRD)

**Nama Brand Resmi:** **SportField** *(folder proyek: `BookLapanganBaru`, rebuild dari `BookingLapanganKel2`)*  
**Versi Dokumen:** 1.2 (Final — Semua Pertanyaan Terbuka Terjawab)  
**Tanggal:** 22 Desember 2026  
**Sumber Analisis (Read-Only):** `C:\laragon\www\BookingLapanganKel2` dan skema database `bookinglapanganb23`

> [!IMPORTANT]
> Dokumen ini **hanya berisi perencanaan**. Tidak ada kode aplikasi yang ditulis dan tidak ada package yang di-install sebelum dokumen ini disetujui.

---

## 1. Latar Belakang

Aplikasi lama (`BookingLapanganKel2`) adalah aplikasi pemesanan lapangan badminton berbasis **PHP native (tanpa framework)**, MySQLi, Tailwind CDN, dan template AdminLTE 3 untuk panel admin. Walaupun fitur bisnisnya sudah cukup lengkap (booking reguler, keranjang, produk tambahan, DP/lunas, membership, reschedule, pembatalan & refund, manajemen keuangan, serta CMS halaman depan), hasil audit kode dan skema database menemukan banyak masalah teknis serius:

1. **Pola kode usang dan tercampur**: HTML, SQL, JavaScript, dan proses bisnis bercampur di file yang sama, serta ada duplikasi file (`riwayat.php` vs `riwayat/riwayat.php`, `public/login.php` vs `auth/login.php`, file debug `check_*.php`, `test_*.php`, `inspect_columns.php`).
2. **Celah keamanan kritis**:
   - Manipulasi harga (*price tampering*) karena harga slot (`booking.php`, `process_checkout.php`, `verifikasi_payment.php`), harga produk tambahan (`produk_tambahan.php`, `payment.php`), dan total bayar member (`member/member.php`) dikirim dari browser/session tanpa dihitung ulang dari database.
   - Potensi *race condition / double booking* karena checkout reguler (`BookingPengguna/process_checkout.php`) dan hold member (`member/member.php`) tidak memakai *database transaction + row-level locking* (`SELECT ... FOR UPDATE`).
   - Endpoint sensitif tanpa otorisasi memadai: `admin/users_hapus.php` tidak memanggil `auth_check.php`; aksi ubah data lewat `GET` tanpa CSRF di `admin/pembayaran_validasi.php`, `admin/member.php`, `admin/lapangan_hapus.php`, dan `admin/pengaturan.php`.
   - SQL injection akibat penggabungan string langsung di banyak query (`include_user/header.php`, `member/member.php`, `BookingPengguna/proses_pembayaran.php`, `BookingPengguna/cancel_booking.php`, `admin/pembatalan_proses.php`, `admin/booking.php`, `admin/keuangan.php`, `admin/pengeluaran.php`, `admin/jadwal_view.php`, `admin/users_hapus.php`).
   - Upload file tanpa validasi MIME type/konten asli pada bukti pembayaran (`BookingPengguna/proses_pembayaran.php`, `member/member.php`) dan foto profil (`update_profile.php`).
   - *Case sensitivity bug* pada path redirect (`admin/auth_check.php` mengarah ke `../Auth/login.php`).
3. **Ketidakkonsistenan database dan kode**:
   - Kolom `member.status` bertipe `ENUM('aktif','nonaktif')` padahal kode `member/member.php` dan `admin/member.php` memakai nilai `'pending'`.
   - Kolom `history_ubah_jadwal.id_detail_booking` bertipe `NOT NULL`, padahal `riwayat/riwayat_api.php` mengirim `NULL` untuk reschedule member.
   - `cron/cron_release_expired_bookings.php` masih mengarah ke nama database lama (`bookinglapanganb2`), dan `cron/cron_auto_booking_member.php` merujuk kolom/tabel yang tidak ada di `bookinglapanganb23`.
   - Trigger `trg_after_pembayaran_update` dan kode PHP `admin/pembayaran_validasi.php` sama-sama memasukkan pemasukan ke tabel `keuangan` (logika terbelah antara trigger SQL dan aplikasi).

Karena itu, aplikasi dibangun ulang dengan **arsitektur modern monorepo**:
- **Backend (`backend/`):** Laravel 13 (PHP 8.3+), Laravel Sanctum mode SPA (cookie), MySQL 8.
- **Frontend (`frontend/`):** Next.js 16 (minimal `16.5.3`), App Router, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Zod.

---

## 2. Tujuan

1. **Meniru seluruh fitur, alur utama, aturan bisnis, dan tema visual wajib biru–putih (+ aksen gold/amber khusus Member/VIP)** dari aplikasi lama.
2. **Menghapus seluruh bug, celah keamanan, duplikasi file, dan pola kode usang** dengan pemisahan bersih antara REST API (Laravel 13) dan UI (Next.js).
3. **Menjamin integritas transaksi wajib**:
   - *Double booking* dicegah di backend menggunakan database transaction dan row-level locking (`lockForUpdate()`).
   - Harga sewa, produk tambahan, DP, sisa bayar, total bayar, dan estimasi refund **selalu dihitung di backend** dari data database.
4. **Menyediakan struktur proyek yang mudah dipelajari** oleh developer dengan latar belakang kuat di PHP/Laravel dan pemula di JavaScript/TypeScript.

---

## 3. Peran Pengguna

Berdasarkan `users.role` (`bookinglapanganb23.users`), `admin/auth_check.php`, `include_user/header.php`, dan `member/member.php`:

| Peran | Kode Role | Deskripsi |
|---|---|---|
| **Tamu (Guest)** | *(belum login)* | Pengunjung publik. Bisa melihat landing page, lapangan, fasilitas, FAQ, testimoni, dan ketersediaan slot jadwal, namun harus login untuk checkout, daftar member, mengirim saran, dan melihat riwayat. |
| **Pengguna (User)** | `user` | Akun terdaftar (langsung aktif tanpa verifikasi email). Bisa booking reguler, mengelola keranjang, bayar DP/lunas, melihat riwayat, reschedule reguler, ajukan batal/refund, daftar member, kirim saran, dan kelola profil. |
| **Member** | `member` | Pengguna yang pendaftaran membership-nya sudah diverifikasi/diaktifkan admin dan masih berlaku (`tanggal_berakhir >= hari ini`). Memiliki akses sama seperti `user` ditambah badge VIP, status aktif di dashboard, riwayat jadwal member, serta hak reschedule jadwal member (kuota 3x per paket). |
| **Admin** | `admin` | Pengelola lapangan. Mengakses seluruh panel admin: dashboard analitik, lapangan, jam operasional & jadwal, booking & walk-in, verifikasi pembayaran & pelunasan offline, refund, member & jadwal member, produk tambahan, keuangan & pengeluaran, saran, pengguna/admin, dan pengaturan halaman depan. |

> **Catatan keamanan dari proyek lama:** Di `include_user/header.php`, `DashPengguna` dan `riwayat.php` mengecek `$user_id != 1` untuk membedakan admin/demo. Di versi baru, otorisasi **wajib** memakai kolom `role` + Laravel Policy/Middleware, **bukan** hardcode ID user.

---

## 4. Daftar Fitur & Kriteria Selesai

Semua fitur di bawah berasal langsung dari proyek lama beserta file sumbernya. Usulan fitur baru dipisah di Bagian 9 (**Usulan**).

### 4.1 Area Publik

| ID | Fitur | Deskripsi Singkat | Sumber Proyek Lama | Kriteria Selesai (Acceptance Criteria) |
|---|---|---|---|---|
| `F-PUB-01` | Landing Page | Menampilkan branding **SportField** (tanpa banner/popup disclaimer project akhir semester), hero section dengan statistik dinamis (`total_lapangan`, `jam_operasional`, `min_dp_persen` = 50%), kartu lapangan aktif, section Penawaran Spesial (Member vs Reguler), fasilitas, testimoni terbaru (3 data), FAQ accordion, footer jam operasional & kontak. | `index.php`, `include_user/header.php`, `include_user/footer.php` | Semua data dinamis diambil dari REST API; halaman responsif mobile–desktop; tautan ke halaman booking & member berfungsi; testimoni anonim menampilkan nama `Pengguna`; DP tampil konsisten **50%**; tidak ada banner/popup disclaimer. |
| `F-PUB-02` | Halaman Kontak, Saran & Testimoni | Menampilkan formulir kirim saran/masukan (nama & email otomatis dari akun, kategori: `fasilitas`, `pelayanan`, `booking`, `harga`, `lainnya`, rating bintang 1–5, pesan, opsi anonim), daftar testimoni terbaru (6 data), dan FAQ. Submit hanya untuk pengguna login. | `kontak.php` | Guest melihat tombol ajakan login & form terkunci; user login dapat mengirim saran dan tersimpan ke DB; rating wajib 1–5; testimoni & FAQ tampil dari API. |

### 4.2 Autentikasi

| ID | Fitur | Deskripsi Singkat | Sumber Proyek Lama | Kriteria Selesai (Acceptance Criteria) |
|---|---|---|---|---|
| `F-AUTH-01` | Registrasi Sederhana & Auto-Login | Daftar akun simpel (nama, username, email — **semua domain email valid**, nomor HP Indonesia dengan prefix `+62`, dan password). Cek keunikan username (*case-insensitive*) dan email di database saat pengisian dan saat pembuatan akun. Tidak ada verifikasi email; akun langsung aktif dan otomatis login setelah register berhasil. | `auth/register.php`, `auth/php/register_process.php`, `auth/php/check_email.php`, `auth/php/check_username.php` | Password ter-hash (`Hash::make`), validasi minimal 6 karakter + huruf kecil + huruf besar + angka; menerima semua email valid (tidak dibatasi domain); nomor HP wajib diisi, prefix `+62` tampil otomatis di input, backend menormalkan input lokal menjadi format `+628xxxxxxxxx`; username unik (*case-insensitive*) dicek di backend & database; tanpa field pekerjaan & konfirmasi password; `is_verified = true` dan `email_verified_at` terisi otomatis saat register; sesi Sanctum langsung aktif; endpoint register diberi rate limit ketat. |
| `F-AUTH-02` | Login & Logout (SPA Cookie) | Login dengan email **atau** username (username peka huruf besar/kecil sesuai proyek lama) dan password. Akun `status = nonaktif` ditolak. Mengupdate `last_login`. Redirect ke dashboard admin jika `admin`, atau beranda/dashboard jika `user`/`member`. Logout otomatis setelah **45 menit** tidak ada aktivitas di web. | `auth/login.php`, `auth/php/logout.php`, `admin/logout.php` | Menggunakan Laravel Sanctum mode SPA (cookie `HttpOnly` + CSRF token); tidak menyimpan token di `localStorage`; logout menghancurkan session dan cookie; frontend + session backend mengakhiri sesi setelah 45 menit idle; endpoint login diberi rate limit ketat. |
| `F-AUTH-03` | Lupa & Reset Password | Pengguna memasukkan email, sistem membuat token acak (`random_bytes` / `Str::random`), menyimpan hash token dengan masa berlaku 10 menit, mengirim link reset via email, dan memperbarui password setelah verifikasi token. | `auth/forgot.php`, `auth/php/send_reset_link.php`, `auth/reset_password.php`, `auth/php/update_password.php` | Token kadaluarsa/tidak valid ditolak; setelah reset berhasil token langsung dihapus; password baru memenuhi aturan keamanan yang sama seperti registrasi; endpoint diberi rate limit. |

### 4.3 Dashboard & Profil Pengguna

| ID | Fitur | Deskripsi Singkat | Sumber Proyek Lama | Kriteria Selesai (Acceptance Criteria) |
|---|---|---|---|---|
| `F-USR-01` | Dashboard Pengguna | Sapaan pengguna (tema emas/VIP jika member aktif), banner status membership aktif (lapangan, durasi, periode), 4 kartu statistik (Riwayat Order, Jadwal Belum Main, Total Durasi jam, Total Pengeluaran), grafik aktivitas bermain, kartu Jadwal Reguler Berikutnya, dan daftar Lapangan Favorit. | `DashPengguna.php`, `assets/js/dashboard.js` | Hanya bisa diakses user login; semua angka & grafik dihitung backend berdasarkan `user_id` sesi (bukan kirim semua data mentah); jadwal berikutnya hanya menampilkan booking aktif yang belum lewat & belum expired. |
| `F-USR-02` | Edit Profil & Foto Profil | Mengubah nama lengkap, username (cek unik), no WhatsApp, pekerjaan (`Pelajar`, `Mahasiswa`, `Wirausaha`, `Pegawai Swasta`, `PNS`, `Freelancer`, `Lainnya` + input custom), dan foto profil. Email bersifat read-only. | `DashPengguna.php`, `update_profile.php`, `check_username.php` | Validasi server-side; upload foto memvalidasi MIME type asli (`jpg`, `jpeg`, `png`, `webp`) & maks 2MB; foto lama dihapus aman dari storage; email tidak dapat diubah lewat request API. |

### 4.4 Booking Reguler & Pembayaran

| ID | Fitur | Deskripsi Singkat | Sumber Proyek Lama | Kriteria Selesai (Acceptance Criteria) |
|---|---|---|---|---|
| `F-BKG-01` | Eksplorasi Lapangan & Cek Slot | Pilih lapangan aktif dan tanggal (minimal hari ini, maksimal H+7 untuk reguler). Menampilkan status hari (`tersedia`, `penuh`, `libur`, `belum_tersedia`, `kadaluarsa`) dan grid slot 60 menit beserta harga dari DB. Slot lewat/dibooking/hold aktif dinonaktifkan. | `BookingPengguna/booking.php` | Semua status slot dihitung backend secara real-time (termasuk mengabaikan hold yang sudah expired); guest tetap bisa melihat jadwal; perubahan tanggal/lapangan memuat ulang data via TanStack Query. |
| `F-BKG-02` | Keranjang Booking | Menambah slot ke keranjang (bisa pilih "Masukkan Keranjang" atau "Langsung Checkout"), menampilkan drawer/sidebar keranjang beserta badge jumlah di navbar desktop & mobile, dan menghapus item dari keranjang. Mencegah slot duplikat. | `BookingPengguna/booking.php`, `include_user/header.php`, `assets/js/booking-script.js` | Tidak menerima harga dari client — UI hanya mengirim ID slot & tanggal, harga selalu diambil dari backend saat render keranjang dan checkout. |
| `F-BKG-03` | Checkout & Hold Slot | Memvalidasi login, mengelompokkan item keranjang berdasarkan lapangan (1 record `booking` per lapangan seperti proyek lama), memeriksa ketersediaan slot, mengunci slot menjadi `hold` dengan batas waktu bayar **7 menit** (timer countdown), dan fitur batalkan hold manual. | `BookingPengguna/process_checkout.php`, `BookingPengguna/cancel_booking.php`, `include_user/release_slots.php` | **Wajib** memakai `DB::transaction()` + `lockForUpdate()` pada baris slot agar *double booking* mustahil saat request bersamaan; total dihitung dari `lapangan.harga_per_jam` di DB; cancel hanya boleh dilakukan pemilik booking dan hanya jika status masih `hold`. |
| `F-BKG-04` | Produk Tambahan (Opsional) | Di antara checkout dan pembayaran, user dapat memilih produk tambahan aktif (perlengkapan/minuman) atau melewati langkah ini, sambil melihat timer countdown **7 menit** & ringkasan booking. Data item tersimpan di tabel terstruktur **`booking_produks`**. | `BookingPengguna/produk_tambahan.php` | Hanya `id_produk` (dan `qty`) yang dikirim ke backend; harga produk diambil dari tabel `produks`, disimpan snapshot ke `booking_produks`, dan dijumlahkan ulang di backend; user dapat menghapus produk sebelum konfirmasi bayar. |
| `F-BKG-05` | Pembayaran Booking Reguler | Memilih metode pembayaran dummy sementara (`qris`, `bca`, `mandiri`), memilih tipe bayar (`lunas` atau **`dp` 50%**), menampilkan instruksi pembayaran (QRIS/nomor rekening dummy dengan tombol salin), kebijakan reschedule & pembatalan (**5 jam**), upload bukti transfer (`jpg`, `png`, `pdf` maks 5MB), dan kirim pembayaran menjadi `menunggu_verifikasi`. | `BookingPengguna/payment.php`, `BookingPengguna/verifikasi_payment.php`, `BookingPengguna/proses_pembayaran.php` | Backend menolak request jika hold sudah expired (>7 menit), booking bukan milik user, atau file bukti tidak lolos validasi MIME & ukuran; nominal bayar (`lunas` = 100% / `dp` = **50%**) dihitung ulang sepenuhnya di backend; setelah submit, slot berubah menjadi `dibooking` dan pembayaran tercatat `menunggu`. |

### 4.5 Membership

| ID | Fitur | Deskripsi Singkat | Sumber Proyek Lama | Kriteria Selesai (Acceptance Criteria) |
|---|---|---|---|---|
| `F-MBR-01` | Pendaftaran Paket Membership (Wizard 4 Langkah) | (1) Pilih lapangan & paket durasi: **1 bulan (4 sesi)**, **2 bulan (8 sesi)**, **3 bulan (12 sesi)** — blokir jika user masih punya member `pending` atau `aktif`. (2) Pilih bulan, tanggal (**boleh lintas bulan berurutan** untuk paket 2/3 bulan), dan slot jam dengan aturan **maksimal 1 slot per minggu ISO** dan hold slot timer countdown **10 menit**. (3) Review jadwal, total biaya, dan pilih metode bayar dummy (`qris`, `bca`, `mandiri`). (4) Upload bukti transfer. Setelah submit, status awal `pending` menunggu verifikasi admin. | `member/member.php`, `member/member.js`, `CRON_SETUP.md` | Slot di-hold & di-submit dalam `DB::transaction()` + `lockForUpdate()`; hold otomatis rilis bila lewat **10 menit**; backend memvalidasi kuota tepat 4/8/12 sesi dan aturan 1 slot/minggu ISO (lintas bulan diizinkan); `total_bayar` dihitung di backend dari `lapangan.harga_per_jam_member × jumlah sesi`; enum `status` mendukung `pending`, `aktif`, `nonaktif`, `ditolak`. |

### 4.6 Riwayat, Reschedule & Pembatalan

| ID | Fitur | Deskripsi Singkat | Sumber Proyek Lama | Kriteria Selesai (Acceptance Criteria) |
|---|---|---|---|---|
| `F-RWY-01` | Riwayat & Detail Booking Reguler + QR Code | Tab Booking Reguler menampilkan daftar sesi dengan kode booking, status pill (normal, menunggu verifikasi, DP belum lunas, lunas, selesai, dibatalkan, ditolak, pengajuan batal/refund), tombol Detail yang menampilkan rincian biaya/DP/sisa, **QR Code Check-in** (bila `disetujui`/`belum lunas`/`dp_bayar`/`selesai`), serta status & gambar bukti refund (bila ada). | `riwayat/riwayat.php`, `riwayat/riwayat_api.php`, `riwayat/riwayat.js` | User hanya bisa melihat booking miliknya sendiri (dicek Policy); QR Code di-generate di frontend berdasarkan kode booking unik; gambar bukti refund diakses lewat URL aman/terautentikasi. |
| `F-RWY-02` | Ubah Jadwal (Reschedule) Reguler | User dapat mengubah tanggal (maks H+7) dan jam untuk 1 sesi booking reguler aktif **minimal 5 jam sebelum jadwal main**. Maksimal **1 kali** ubah jadwal per sesi. | `riwayat/riwayat.php`, `riwayat/riwayat_api.php`, `riwayat/riwayat.js` | Menggunakan `DB::transaction()` + `lockForUpdate()` pada sesi lama & slot baru; melepas slot lama, mengunci slot baru, mencatat `history_ubah_jadwal`; menolak jika kuota habis atau kurang dari 5 jam sebelum main. |
| `F-RWY-03` | Pengajuan Pembatalan & Refund Reguler | User mengajukan pembatalan **per sesi (`detail_booking_id`)** minimal **5 jam sebelum jadwal main** dengan mengisi nama pemilik rekening, bank/e-wallet (`BCA`, `BRI`, `Mandiri`, `DANA`, `OVO`, `GOPAY`), dan nomor rekening. Estimasi refund dihitung per sesi (lunas = harga sesi; DP 50% = proporsional `harga_sesi * (dp_amount / total_amount)`). Hanya slot sesi tersebut yang dilepas; booking induk menjadi `dibatalkan` hanya jika seluruh sesi sudah dibatalkan. | `riwayat/riwayat.php`, `riwayat/riwayat_api.php`, `riwayat/riwayat.js`, `BookingPengguna/payment.php` | Nilai refund **selalu dihitung ulang di backend**; sesi lain dalam booking yang sama tetap aktif; mencegah pengajuan duplikat pada sesi yang sama; menggunakan `DB::transaction()` + `lockForUpdate()`. |
| `F-RWY-04` | Riwayat Membership, QR Code Member & Reschedule Member | Tab Membership menampilkan daftar paket (`pending`, `aktif`, `nonaktif`, `ditolak`), periode, jumlah sesi, sisa kuota ubah jadwal (**maks 3x per paket**), modal detail daftar sesi + QR Code Member jika aktif, serta form reschedule sesi mendatang (**wajib di dalam masa aktif paket**, **tanpa fitur refund mandiri**). | `riwayat/riwayat.php`, `riwayat/riwayat_api.php`, `riwayat/riwayat.js` | Hanya pemilik membership yang bisa mengakses & reschedule; tanggal baru ditolak bila di luar `tanggal_mulai`–`tanggal_berakhir`; tidak ada endpoint/tombol refund member; transaksi menggunakan `lockForUpdate()`; `history_ubah_jadwals.detail_booking_id` boleh `NULL`. |

### 4.7 Panel Admin

| ID | Fitur | Deskripsi Singkat | Sumber Proyek Lama | Kriteria Selesai (Acceptance Criteria) |
|---|---|---|---|---|
| `F-ADM-01` | Dashboard Admin & Notifikasi | Kartu KPI (Total Booking, Pengguna Terdaftar, Data Lapangan, Pembayaran Valid, Member Aktif), grafik booking per bulan, grafik pie status booking, grafik keuangan bulanan (pemasukan vs pengeluaran), dan dropdown notifikasi jumlah booking `menunggu`, pembayaran `menunggu`, & refund `pending`. | `admin/dashboard.php`, `includes/sidebar.php` | Semua endpoint hanya bisa diakses role `admin`; agregasi memakai `COUNT(*)` / `SUM(...)` SQL (bukan load semua baris). |
| `F-ADM-02` | Manajemen Lapangan | Lihat daftar lapangan, tambah, edit, hapus, ubah status (`aktif`/`nonaktif`), atur `harga_per_jam`, `harga_per_jam_member`, `tipe`, `deskripsi`, dan upload foto lapangan. | `admin/lapangan.php`, `admin/lapangan_tambah.php`, `admin/lapangan_edit.php`, `admin/lapangan_hapus.php` | Validasi MIME foto; aksi hapus pakai HTTP `DELETE` dengan konfirmasi; mencegah hapus lapangan jika masih ada booking aktif atau memakai soft delete (lihat *Usulan*). |
| `F-ADM-03` | Jam Operasional, Jadwal & Sinkronisasi | Atur jam buka/tutup per hari (`Senin`–`Minggu`), lihat master `jadwal_waktu`, daftar `jadwal_harian`, tampilan matrix `jadwal_view` (filter lapangan & tanggal), ubah status slot manual (`tersedia`/`dibooking`), jalankan sinkronisasi jadwal **150 hari ke depan** & lihat `log_sinkronisasi`. | `admin/jam_operasional.php`, `admin/jadwal_waktu.php`, `admin/jadwal_harian.php`, `admin/jadwal_view.php`, `admin/jadwal_singkronisasi.php`, `admin/jadwal_sinkron_proses.php`, `admin/ubah_status_slot.php`, `cron/cron_generate_jadwal.php` | Sinkronisasi idempotent (tidak membuat duplikat), dijalankan dalam transaksi dengan batch insert; perubahan jam operasional memicu opsi/job sinkronisasi; ubah status slot pakai `PATCH` + locking agar tidak menimpa booking aktif. |
| `F-ADM-04` | Manajemen Booking, Walk-In & Invoice | Filter daftar booking (tanggal mulai/selesai & status), kartu statistik periode, tambah **booking walk-in** (customer baru/guest, pilih lapangan, tanggal, slot jam **harus berurutan**, tambah produk qty opsional, langsung `disetujui`/`lunas` + catat pembayaran tunai & keuangan), detail booking, edit status/reschedule admin, dan cetak invoice. | `admin/booking.php`, `admin/booking_detail.php`, `admin/booking_edit.php`, `admin/booking_get_slot.php`, `admin/invoice_booking.php` | Walk-in & reschedule admin memakai `DB::transaction()` + `lockForUpdate()`, harga dihitung backend; validasi slot berurutan; tampilan invoice siap cetak / print-friendly di Next.js. |
| `F-ADM-05` | Verifikasi Pembayaran & Pelunasan Manual | Filter daftar pembayaran (tanggal & status), statistik uang masuk/pending/total transaksi, lihat bukti transfer, aksi `valid` / `tolak` (menolak mengubah booking jadi `ditolak`), dan aksi `pelunasan` offline/tunai (mengisi sisa tagihan jadi 0, booking `lunas` & `disetujui`). | `admin/pembayaran.php`, `admin/pembayaran_validasi.php` | Semua aksi memakai `POST`/`PATCH` (bukan `GET`!), transaksi DB, idempotent (tidak bisa memproses pembayaran yang sudah diproses); **satu sumber pencatatan ke `keuangan`** (di Service Laravel, bukan dobel dengan trigger DB). |
| `F-ADM-06` | Manajemen Pembatalan & Refund | Daftar pengajuan refund, approve (wajib upload bukti transfer refund + catatan), reject (wajib isi alasan penolakan), dan hapus pengajuan. | `admin/pembatalan_booking.php`, `admin/pembatalan_fetch.php`, `admin/pembatalan_proses.php`, `admin/pembatalan_hapus.php` | Validasi MIME upload bukti refund; query terparameterisasi Eloquent; mencatat `processed_by` dan `processed_at`. |
| `F-ADM-07` | Manajemen Member & Jadwal Member | Validasi member `pending` → `aktif` (ubah `users.role` jadi `member`, aktifkan `member_jadwal`, setujui booking member, catat pemasukan ke `keuangan`), **tolak member `pending` → `ditolak`** (beserta alasan & lepas slot yang di-booking/hold), tambah member manual oleh admin, dan tambah/kelola jadwal member mingguan (validasi masa aktif & 1x/minggu). | `admin/member.php`, `admin/member_jadwal.php`, `admin/member_jadwal_get_slot.php` | Aksi validasi & tolak memakai `POST` (bukan `GET`); penolakan wajib dalam transaksi & melepas slot; harga member dihitung backend; tambah jadwal member memakai `DB::transaction()` + `lockForUpdate()`. |
| `F-ADM-08` | Manajemen Produk Tambahan | CRUD produk tambahan (`nama_produk`, `kategori`, `harga`, `deskripsi`, `foto`, `status`). | `admin/produk.php`, `admin/produk_proses.php`, `admin/produk_fetch.php`, `admin/produk_edit_proses.php`, `admin/produk_hapus.php` | Validasi harga numerik >= 0; validasi MIME upload foto; query terparameterisasi. |
| `F-ADM-09` | Laporan Keuangan & Pengeluaran | Rekap transaksi keuangan (filter tanggal & jenis `pemasukan`/`pengeluaran`), total pemasukan/pengeluaran/laba bersih & jumlah transaksi, edit transaksi dengan audit trail (`updated_by`, `updated_at`) dan peringatan bila terhubung booking. CRUD data pengeluaran (tanggal, kategori, keterangan, jumlah, audit `input_by`/`updated_by`) yang **otomatis tersinkron ke tabel `keuangans`**. | `admin/keuangan.php`, `admin/keuangan_edit.php`, `admin/keuangan_fetch.php`, `admin/keuangan_proses.php`, `admin/pengeluaran.php`, `admin/pengeluaran_tambah.php`, `admin/pengeluaran_edit.php` | Semua filter menggunakan query binding; audit trail otomatis terisi dari user login (`auth()->id()`); tambah/edit/hapus pengeluaran otomatis membuat/memperbarui/menghapus baris terkait di `keuangans` dalam `DB::transaction()`. |
| `F-ADM-10` | Manajemen Saran & Masukan | Lihat daftar saran (rating, kategori, anonim/tidak, tanggal), modal detail pesan lengkap, dan hapus saran. | `admin/saran.php`, `admin/saran_fetch_detail.php` | Hanya admin; hapus pakai `DELETE`. |
| `F-ADM-11` | Manajemen Pengguna & Admin | Daftar pengguna (`user`/`member`) beserta status member, total booking, total jadwal member, total pembayaran; hapus pengguna. Daftar & CRUD admin (nama, username, email, no HP, password, foto profil). | `admin/users.php`, `admin/users_hapus.php`, `admin/admin.php`, `admin/admin_tambah.php`, `admin/admin_edit.php` | **Wajib** terproteksi auth + role `admin` (memperbaiki bug kritis `users_hapus.php`); admin tidak boleh menghapus akunnya sendiri secara tidak sengaja; password tidak pernah dikembalikan di response API. |
| `F-ADM-12` | Pengaturan Halaman Depan | Edit `web_config` (`total_lapangan`, `jam_operasional`, `min_dp_persen`), CRUD `fasilitas` (`icon`, `nama`, `deskripsi`), dan CRUD `faq` (`pertanyaan`, `jawaban`). | `admin/pengaturan.php` | Semua aksi ubah/hapus memakai `POST`/`PUT`/`DELETE` (bukan `GET` seperti proyek lama); perubahan langsung tercermin di landing page. |

### 4.8 Sistem Otomatis (Scheduler)

| ID | Fitur | Deskripsi Singkat | Sumber Proyek Lama | Kriteria Selesai (Acceptance Criteria) |
|---|---|---|---|---|
| `F-SYS-01` | Otomatisasi Tugas Terjadwal | (1) Rilis slot `hold` reguler & member yang sudah expired. (2) Ubah booking `disetujui` yang waktu mainnya sudah lewat menjadi `selesai`. (3) Nonaktifkan membership yang `tanggal_berakhir < hari ini` dan kembalikan role user ke `user` (kecuali admin). (4) Generate jadwal harian ke depan agar slot selalu tersedia. | `include_user/release_slots.php`, `cron/cron_release_expired_bookings.php`, `cron/cron_generate_jadwal.php`, `admin/booking.php`, `admin/member.php` | Diimplementasikan sebagai Artisan Command & Laravel Scheduler (`routes/console.php`), idempotent, aman dijalankan berulang (memakai locking transaksi), tercatat di log Laravel. |

---

## 5. Alur Pengguna Utama

### 5.1 Alur Booking Reguler (User / Member)
```
Landing Page / Lapangan
  → Pilih Lapangan & Tanggal (maks H+7)
  → Klik Slot Jam (Masukkan Keranjang / Langsung Checkout)
  → Klik Checkout [Backend: DB transaction + lockForUpdate + status 'hold' + timer countdown + hitung total]
  → Pilih Produk Tambahan (opsional) atau Lewati
  → Pilih Metode (QRIS/BCA/Mandiri) & Tipe Bayar (Lunas/DP)
  → Upload Bukti Transfer & Konfirmasi [Backend: validasi file + hitung ulang nominal + status 'menunggu_verifikasi' + slot 'dibooking']
  → Admin Verifikasi Pembayaran [valid → disetujui/belum lunas + catat keuangan | tidak_valid → ditolak]
  → User Lihat Riwayat & QR Code Check-in
```

### 5.2 Alur Pendaftaran Membership
```
Halaman Member
  → Pilih Lapangan & Paket (1/2/3 bulan = 4/8/12 sesi) [cek tidak ada member pending/aktif]
  → Pilih Bulan, Tanggal, & Slot Jam (1 sesi per minggu ISO; tiap klik langsung hold dengan timer)
  → Review Jadwal, Total Harga, & Pilih Metode Bayar
  → Upload Bukti Transfer & Kirim [Backend: transaction + lock + hitung total + status 'pending']
  → Admin Verifikasi Member [status 'aktif' + role user → 'member' + catat keuangan]
  → Member Lihat Jadwal & QR Code Member di Riwayat
```

### 5.3 Alur Reschedule & Pembatalan/Refund
- **Reschedule Reguler**: Riwayat → Pilih "Ubah Jadwal" (jika sebelum batas waktu & belum pernah reschedule) → Pilih tanggal (maks H+7) & slot baru tersedia → Simpan (`lockForUpdate`, lepas lama, kunci baru, catat history).
- **Reschedule Member**: Riwayat (tab Member) → Pilih "Ubah Jadwal" (jika sisa kuota > 0 dari maks 3) → Pilih sesi mendatang → Pilih tanggal & slot baru → Simpan.
- **Pembatalan & Refund Reguler**: Riwayat → Pilih "Batalkan" → Isi bank/e-wallet, no rekening, atas nama → Backend hitung estimasi refund → Lepas slot & buat pengajuan `pending` → Admin proses (`approve` + upload bukti refund **atau** `reject` + alasan) → User lihat status & bukti refund di Detail Riwayat.

---

## 6. Aturan Bisnis

### 6.1 Aturan Bisnis Wajib di Versi Baru (Non-Negotiable)
1. **Pencegahan Double Booking**: Setiap proses hold, checkout, reschedule (user/member/admin), booking walk-in, dan penambahan jadwal member **wajib** berada di dalam database transaction (`DB::transaction()`) dengan row-level locking (`lockForUpdate()`) pada baris `jadwal_detail`, ditambah unique constraint pada database (`jadwal_detail`: `(id_jadwal_harian, id_jadwal_waktu)` dan `jadwal_harian`: `(id_lapangan, tanggal)`).
2. **Perhitungan Harga & Total di Backend**: Frontend **dilarang** menjadi sumber harga atau total. Backend wajib menghitung:
   - Subtotal sewa reguler dari `lapangan.harga_per_jam × durasi_jam`.
   - Subtotal sewa member dari `lapangan.harga_per_jam_member × jumlah_sesi`.
   - Subtotal produk tambahan dari `produk.harga × qty`.
   - Nilai DP, sisa tagihan, dan grand total.
   - Nilai estimasi refund (`lunas` = harga sesi; `dp_bayar` = proporsional `harga_sesi × (dp_amount / total_amount)`).

### 6.2 Aturan Bisnis dari Proyek Lama
1. Booking reguler hanya dibuka mulai hari ini sampai **H+7** (`booking.php`).
2. Jam yang sudah lewat pada hari ini tidak dapat dipesan (`booking.php`, `member.js`).
3. Satu slot berdurasi **60 menit** (`booking.php`, `jadwal_sinkron_proses.php`).
4. Keranjang multi-lapangan dipecah menjadi 1 record `booking` per lapangan (`process_checkout.php`).
5. Booking walk-in admin mensyaratkan slot jam yang dipilih **harus berurutan** (`admin/booking.php`).
6. Paket membership: **1 bulan = 4 sesi**, **2 bulan = 8 sesi**, **3 bulan = 12 sesi**; maksimal **1 jadwal per minggu ISO**; paket 2/3 bulan **boleh lintas bulan berurutan** (`member/member.php`, `member/member.js`, `admin/member_jadwal.php`, keputusan pemilik proyek).
7. User yang masih memiliki membership `pending` atau `aktif` (belum kadaluarsa) tidak bisa mendaftar membership baru (`member/member.php`, `member/member.js`).
8. Batas waktu **reschedule** dan **pembatalan** booking reguler sama-sama **5 jam sebelum jadwal main**; maksimal **1 kali** reschedule per sesi; pembatalan dilakukan **per sesi** (keputusan pemilik proyek).
9. Batas reschedule member: maksimal **3 kali** per paket membership, **wajib di dalam masa aktif paket (`tanggal_mulai`–`tanggal_berakhir`)**, dan **tanpa fitur refund mandiri** (`riwayat/riwayat.php`, `riwayat_api.php`, keputusan pemilik proyek).
10. DP booking reguler adalah **50%** dari grand total (sewa + produk tambahan). Durasi hold slot: **7 menit** untuk reguler, **10 menit** untuk member. Jam operasional default seeder: **Senin–Sabtu `07:00–23:00`**, **Minggu `08:00–22:00`** (keputusan pemilik proyek).
11. Booking `disetujui` yang waktu mainnya sudah lewat otomatis berubah menjadi `selesai` (`admin/booking.php`).
12. Membership yang melewati `tanggal_berakhir` otomatis berubah menjadi `nonaktif`, jadwal membernya ikut `nonaktif`, dan role user kembali menjadi `user` (`admin/member.php`).
13. Registrasi akun: menerima **semua domain email valid**; username unik (*case-insensitive*) dicek terhadap database; nomor HP/WhatsApp wajib diisi dengan prefix `+62` untuk region Indonesia dan dinormalkan backend ke format `+628xxxxxxxxx`; password minimal 6 karakter dan harus memuat huruf kecil, huruf besar, serta angka; **tanpa verifikasi email** — akun langsung aktif (`is_verified = true`) dan otomatis login setelah registrasi; token reset password berlaku 10 menit (`auth/php/register_process.php`, `auth/php/send_reset_link.php`, keputusan pemilik proyek).
14. Username login dicek *case-sensitive* (`auth/login.php`); pengguna yang tidak aktif di web selama **45 menit** otomatis logout (`SESSION_LIFETIME=45` + idle timer frontend).
15. Slot yang ditandai `hold` tidak bisa diambil user lain selama `expired_at > NOW()`, dan otomatis dilepas bila melewati waktu batas (`booking.php`, `include_user/release_slots.php`).
16. Setiap tambah/edit/hapus `pengeluaran` otomatis tersinkron ke tabel `keuangans` dalam satu transaksi database agar laporan laba bersih selalu akurat (keputusan pemilik proyek).

---

## 7. Kebutuhan Non-Fungsional

1. **Keamanan**:
   - Laravel Sanctum SPA cookie (`HttpOnly`, `SameSite=Lax`, CSRF token protection).
   - Validasi input menggunakan Laravel Form Request (backend) dan Zod (frontend).
   - Semua query memakai Eloquent / Query Builder terparameterisasi (bebas SQL injection).
   - Laravel Policy & Middleware berbasis role di **setiap** endpoint terproteksi.
   - Upload file divalidasi berdasarkan MIME type asli & ukuran, disimpan dengan nama UUID acak di storage Laravel (non-eksekusi PHP). File sensitif (bukti pembayaran & bukti refund) dilayani melalui endpoint terotorisasi, bukan URL publik terbuka.
   - Rate limiting pada endpoint autentikasi: login 5 percobaan/menit per identifier+IP (dan 15/menit per IP), register 3/menit per IP, check-availability 20/menit per IP, forgot/reset password 3/menit per email+IP.
   - Tidak ada kredensial/rahasia di repository Git (`.env` di-gitignore).
2. **Keandalan & Integritas Data**:
   - Single source of truth untuk pencatatan keuangan (hapus duplikasi antara trigger SQL & kode PHP).
   - Idempotensi pada job scheduler dan aksi verifikasi pembayaran.
   - Timezone konsisten `Asia/Jakarta` di backend (config app) dan format tampilan `id-ID` di frontend.
3. **Performa & Responsivitas**:
   - Pagination server-side untuk tabel daftar admin (booking, pembayaran, pengguna, keuangan, pengeluaran, saran).
   - Endpoint dashboard memakai agregasi SQL (`COUNT`, `SUM`, `GROUP BY`).
   - UI responsif untuk mobile, tablet, dan desktop.
4. **Keterbacaan & Maintainability**:
   - Monorepo terpisah (`backend/` dan `frontend/`) dengan dependency dan `.env` masing-masing, hanya berkomunikasi via REST API.
   - Standar kode konsisten (PSR-12 / Laravel Pint di backend; TypeScript strict + ESLint di frontend).
   - API response JSON konsisten (envelope standar `{ data, message, meta }`).

---

## 8. Hal di Luar Cakupan (Out of Scope)

1. Integrasi *payment gateway* otomatis (Midtrans / Xendit / Virtual Account otomatis) — pembayaran tetap manual upload bukti + verifikasi admin seperti proyek lama.
2. Notifikasi WhatsApp/SMS otomatis atau push notification.
3. Aplikasi mobile native (Android/iOS).
4. Multi-cabang / multi-tenant (hanya 1 lokasi venue badminton seperti proyek lama).
5. Migrasi data historis dummy dari `bookinglapanganb23` secara otomatis (hanya skema bersih + seeder data contoh untuk pengembangan).

---

## 9. Usulan (Fitur / Perbaikan Baru di Luar Proyek Lama)

Bagian ini berisi usulan fitur/perbaikan baru. Status **Disetujui** akan masuk ke tahap implementasi; sisanya opsional menunggu konfirmasi:

1. **[DISETUJUI] Tabel `booking_produks` terstruktur** — Menggantikan kolom teks `booking.info_produk` agar laporan penjualan produk, kuantitas, dan subtotal akurat (termasuk saat walk-in & booking reguler).
2. **[DISETUJUI] Penyatuan buku besar `keuangans`** — Saat admin menambah/mengedit/menghapus pengeluaran, sistem otomatis mencatat/memperbarui baris terkait di `keuangans` sehingga laporan laba bersih selalu sinkron.
3. **[DISETUJUI] Tombol Tolak Pendaftaran Member** — Admin dapat menolak pendaftaran member `pending` → `ditolak` beserta alasan dan otomatis melepas slot terkait.
4. **[RENCANA LANJUTAN] Login dengan Google (OAuth / Laravel Socialite)** — Diminta oleh pemilik proyek untuk tahap selanjutnya. Di MVP ini, tabel `users` sudah menerima semua email valid (dan dapat disiapkan kolom nullable `google_id` bila diinginkan).
5. Soft Deletes (`deleted_at`) — Untuk `users`, `lapangan`, dan `produk` agar riwayat transaksi lama tidak hilang karena `ON DELETE CASCADE`.
6. Verifikasi Check-in QR Code di Admin — Karena user & member sudah punya QR Code di riwayat, admin bisa memindai/input kode booking untuk validasi kedatangan.
7. Pengaturan Rekening & QRIS Dinamis — Saat ini masih memakai data dummy; nanti bisa dipindah ke `web_configs` / tabel `metode_pembayarans` agar mudah diubah admin.
8. Penambahan Kuantitas (`qty`) pada Produk Tambahan User — Menyamakan pengalaman checkout user reguler dengan walk-in admin.
9. Alasan Penolakan Pembayaran — Memanfaatkan kolom `alasan_penolakan` agar user tahu sebab penolakan bukti transfer reguler di halaman riwayat.

---

## 10. Keputusan & Pertanyaan Terbuka

### 10.1 Sudah Diputuskan (22 Desember 2026)

| No | Topik | Keputusan Final |
|---|---|---|
| 1 | Persentase DP | **50%** dari grand total (`min_dp_persen` default `50`). |
| 2 | Batas waktu batal & reschedule reguler | Sama-sama **5 jam sebelum jadwal main**. |
| 3 | Durasi timer `hold` | Reguler **7 menit**, Member **10 menit**. |
| 4 | Jadwal member lintas bulan | **Diperbolehkan** lintas 2–3 bulan berurutan (tetap maks 1 slot/minggu ISO). |
| 5 | Jam operasional default seeder | **Opsi B:** Senin–Sabtu `07:00–23:00`, Minggu `08:00–22:00`. |
| 6 | Cakupan pembatalan booking reguler | **Per sesi** (`detail_booking_id`), sesi lain tetap aktif. |
| 7 | Domain email registrasi | **Semua email valid** (mendukung rencana Google Login nanti). |
| 8 | Produk tambahan multi-lapangan | **Buat tabel baru `booking_produks`**. |
| 9 | Nama brand resmi | **SportField**. |
| 10 | Data rekening & QRIS | **Dummy / placeholder** sementara. |
| 11 | Penyatuan `pengeluarans` & `keuangans` | **Ya**, otomatis tersinkron ke `keuangans`. |
| 12 | Reschedule & refund member | Reschedule **wajib dalam masa aktif paket** (`tanggal_mulai`–`tanggal_berakhir`) dan **tanpa refund mandiri**. |
| 13 | Tombol Tolak Member di admin | **Ya, ditambahkan** (dengan pelepasan slot otomatis). |
| 14 | Alur auth versi portofolio | Register sederhana (nama, username, email, nomor HP prefix `+62`, password) tanpa verifikasi email & auto-login; login hanya cek kredensial + status aktif; auto logout setelah 45 menit idle; rate limit auth diperketat. |
| — | Banner/popup disclaimer proyek | **Dihilangkan** (tidak ditampilkan). |

### 10.2 Masih Terbuka

*Tidak ada pertanyaan terbuka tersisa — seluruh dokumen perencanaan siap untuk tahap implementasi setelah persetujuan akhir.*
