'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';

function RedirectLegacyOtpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get('email');

  useEffect(() => {
    const query = email ? `?email=${encodeURIComponent(email)}` : '';
    router.replace(`/verifikasi-email${query}`);
  }, [email, router]);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#f6f8fb] text-sm text-slate-500">
      Mengalihkan ke halaman verifikasi email...
    </div>
  );
}

export default function VerifikasiOtpPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-[#f6f8fb] text-sm text-slate-500">
          Mengalihkan...
        </div>
      }
    >
      <RedirectLegacyOtpContent />
    </Suspense>
  );
}
