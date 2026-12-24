# SportField (`BookLapanganBaru`)

> **Status Proyek:** Tahap Perencanaan *(belum ada kode aplikasi maupun instalasi dependency)*.

Rebuild modern aplikasi booking lapangan badminton dari proyek lama (`BookingLapanganKel2`, *read-only*) menggunakan arsitektur monorepo:

- **`backend/`** — Laravel 13 (PHP 8.3+), Laravel Sanctum mode SPA (cookie), MySQL 8
- **`frontend/`** — Next.js 16 (minimal `16.5.3`), App Router, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Zod

## Dokumentasi Perencanaan

| Dokumen | Isi |
|---|---|
| [`AGENTS.md`](./AGENTS.md) | Instruksi ringkas untuk AI agent |
| [`docs/PRD.md`](./docs/PRD.md) | Kebutuhan produk, fitur ber-ID & file sumber lama, aturan bisnis, usulan, dan pertanyaan terbuka |
| [`docs/DESIGN.md`](./docs/DESIGN.md) | Arsitektur, ERD Mermaid, skema database, endpoint REST API, RBAC, struktur folder, dan design tokens |
| [`docs/WORKFLOW.md`](./docs/WORKFLOW.md) | Urutan pengerjaan, panduan Laragon, aturan branch/commit, testing, dan Definition of Done |
| [`docs/TODO.md`](./docs/TODO.md) | Checklist tugas per tahap lengkap dengan ID & cara verifikasi |
| [`docs/AGENT.md`](./docs/AGENT.md) | Standar kode, larangan, format laporan, dan panduan mentoring |
