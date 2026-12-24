import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 text-center">
      <div className="max-w-lg rounded-2xl border bg-card p-8 shadow-sm">
        <span className="inline-flex items-center rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand-dark">
          Tahap 1 Setup Selesai
        </span>
        <h1 className="mt-4 font-heading text-3xl font-bold text-slate-900">
          Sport<span className="text-brand">Field</span>
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Fondasi Next.js 16.5.3, Tailwind CSS, shadcn/ui, font Inter &amp; Poppins,
          serta tema biru–putih (+ gold khusus Member) sudah siap.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button>Tema Utama Biru</Button>
          <span className="inline-flex items-center rounded-lg bg-vip-gold px-4 py-2 text-sm font-semibold text-slate-900">
            Aksen Gold Member
          </span>
        </div>
      </div>
    </main>
  );
}
