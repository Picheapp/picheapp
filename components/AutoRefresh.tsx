'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** Refresca los datos del servidor cada X segundos (chat casi en tiempo real). */
export default function AutoRefresh({ every = 5000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, every);
    return () => clearInterval(t);
  }, [router, every]);
  return null;
}
