'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
export default function Refresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 15000);
    return () => clearInterval(timer);
  }, [router]);
  return <small>Actualización automática cada 15 segundos</small>;
}
