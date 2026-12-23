'use client';
import { useEffect, useState } from 'react';
import { T, useLocale } from '@/components/I18n';
import { isNativeApp } from '@/components/PushToggle';

// Safari abre el pase directo. El visor dentro de la app de Pichea no puede, así que ahí se abre en Safari.
export default function WalletLink({ href, google = null, className, demo = false }: { href: string | null; google?: string | null; className?: string; demo?: boolean }) {
  const { locale } = useLocale();
  const [phone, setPhone] = useState<'apple' | 'google' | null>(null);
  // Cada teléfono ve solo su Wallet. En computadora salen los dos.
  useEffect(() => { const ua = navigator.userAgent; setPhone(/android/i.test(ua) ? 'google' : /iphone|ipad|ipod/i.test(ua) ? 'apple' : null); }, []);
  const open = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (demo) return e.preventDefault();
    if (!isNativeApp()) return;
    e.preventDefault();
    window.open(e.currentTarget.href, '_blank');
  };
  return <>
    {href && (phone !== 'google' || !google) && <a href={href} className={className} onClick={open}><T es="Añadir a Apple Wallet" en="Add to Apple Wallet"/></a>}
    {google && phone !== 'apple' && <a href={google} data-wallet="google" className={className} onClick={open}>
      <img src={locale === 'en' ? '/google-wallet-en-us.svg' : '/google-wallet-es-us.svg'}
        alt={locale === 'en' ? 'Add to Google Wallet' : 'Añadir a Google Wallet'}
        height={48} style={{ display: 'block', maxWidth: '100%', width: 'auto' }} />
    </a>}
  </>;
}
