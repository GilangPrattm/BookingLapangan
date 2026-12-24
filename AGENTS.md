# AGENTS.md

Sebelum melakukan pekerjaan apa pun di repository ini, **WAJIB** baca dokumen berikut secara berurutan:

1. [`docs/AGENT.md`](./docs/AGENT.md) — peran AI, standar kode Laravel 13 & Next.js 16.5.3, larangan, format laporan, dan kapan harus berhenti bertanya.
2. [`docs/PRD.md`](./docs/PRD.md) — kebutuhan produk, daftar fitur ber-ID, aturan bisnis wajib, usulan, dan pertanyaan terbuka.
3. [`docs/DESIGN.md`](./docs/DESIGN.md) — arsitektur, ERD, rincian tabel, kontrak REST API, RBAC, struktur folder, dan sistem desain UI.
4. [`docs/WORKFLOW.md`](./docs/WORKFLOW.md) — urutan pengerjaan, cara menjalankan di Laragon, aturan Git, strategi testing, dan Definition of Done.
5. [`docs/TODO.md`](./docs/TODO.md) — checklist tugas kecil per tahap beserta cara verifikasinya.

**Aturan singkat:**
- Jangan pernah mengubah folder proyek lama `C:\laragon\www\BookingLapanganKel2` (read-only).
- Jangan menulis kode atau meng-install package sebelum tahap perencanaan & pertanyaan terbuka disetujui pemilik proyek.
- Jangan menebak aturan bisnis yang belum jelas; tanyakan dulu.
- Double booking wajib dicegah di backend (`DB::transaction()` + `lockForUpdate()`) dan semua harga/total/refund wajib dihitung di backend.
- Setelah suatu perubahan selesai dikerjakan dan lulus verifikasi (tes/lint/build sesuai cakupan perubahan), langsung simpan perubahan ke Git (`git commit` dengan format Conventional Commits setelah memastikan tidak ada `.env`/rahasia yang ikut ter-stage); hanya lakukan `git push` jika diminta pemilik proyek.
