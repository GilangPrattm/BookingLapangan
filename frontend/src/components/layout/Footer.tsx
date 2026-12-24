import Link from 'next/link';
import { Clock, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { SportFieldLogo } from '@/components/brand/SportFieldLogo';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200/80 bg-gradient-to-b from-[#0b4ca6] to-[#08377a] text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          {/* Kolom 1: Brand */}
          <div className="space-y-4">
            <SportFieldLogo variant="light" size="md" showTagline />
            <p className="text-sm leading-relaxed text-blue-100/85">
              Arena badminton modern dengan pemesanan slot real-time, kunci
              jadwal otomatis tanpa bentrok, dan keuntungan paket Member VIP.
            </p>
            <div className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-medium text-blue-100 ring-1 ring-white/15">
              <ShieldCheck className="h-4 w-4 text-[#facc15]" />
              <span>Konfirmasi Transparan & Aman</span>
            </div>
          </div>

          {/* Kolom 2: Navigasi */}
          <div>
            <h3 className="font-heading text-sm font-bold tracking-wider uppercase text-blue-200">
              Menu Utama
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-blue-100/90">
              <li>
                <Link
                  href="/"
                  className="inline-block transition-transform duration-200 hover:translate-x-1 hover:text-[#facc15]"
                >
                  Beranda
                </Link>
              </li>
              <li>
                <Link
                  href="/lapangan"
                  className="inline-block transition-transform duration-200 hover:translate-x-1 hover:text-[#facc15]"
                >
                  Pesan Lapangan Reguler
                </Link>
              </li>
              <li>
                <Link
                  href="/member"
                  className="inline-block transition-transform duration-200 hover:translate-x-1 hover:text-[#facc15]"
                >
                  Daftar Member VIP
                </Link>
              </li>
              <li>
                <Link
                  href="/kontak"
                  className="inline-block transition-transform duration-200 hover:translate-x-1 hover:text-[#facc15]"
                >
                  Kontak & Saran
                </Link>
              </li>
            </ul>
          </div>

          {/* Kolom 3: Jam Operasional */}
          <div>
            <h3 className="font-heading text-sm font-bold tracking-wider uppercase text-blue-200">
              Jam Operasional
            </h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li className="flex items-start gap-2.5 rounded-xl bg-white/8 p-3 ring-1 ring-white/10">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#facc15]" />
                <div>
                  <p className="font-semibold text-white">Senin – Sabtu</p>
                  <p className="font-mono text-xs text-blue-100/85">
                    07:00 – 23:00 WIB
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-2.5 rounded-xl bg-white/8 p-3 ring-1 ring-white/10">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#facc15]" />
                <div>
                  <p className="font-semibold text-white">Minggu</p>
                  <p className="font-mono text-xs text-blue-100/85">
                    08:00 – 22:00 WIB
                  </p>
                </div>
              </li>
            </ul>
          </div>

          {/* Kolom 4: Kontak */}
          <div>
            <h3 className="font-heading text-sm font-bold tracking-wider uppercase text-blue-200">
              Lokasi & Bantuan
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-blue-100/90">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#facc15]" />
                <span>GOR SportField Badminton Arena, Indonesia</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#facc15]" />
                <span>+62 812-0000-8899 (Resepsionis)</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/15 pt-6 text-xs text-blue-100/75 sm:flex-row">
          <p>&copy; 2026 SportField. All rights reserved.</p>
          <p>Booking Lapangan Badminton Cepat & Terjadwal</p>
        </div>
      </div>
    </footer>
  );
}
