'use client';
import { useEffect, useState } from 'react';
import { T, useLocale } from '@/components/I18n';
import { isNativeApp } from '@/components/PushToggle';

// Botón oficial de Google (public/wallet). Google no deja cambiarle el color, la letra ni la forma: solo el tamaño, sin bajar de 48 px de alto.
const googleButton = { es: { src: '/wallet/google-wallet-es.svg', w: 378, alt: 'Agregar a la Billetera de Google' }, en: { src: '/wallet/google-wallet-en.svg', w: 283, alt: 'Add to Google Wallet' } };

// Safari abre el pase directo. El visor dentro de la app de Pichea no puede, así que ahí se abre en el navegador.
export default function WalletLink({ href, google = null, className, demo = false, onPick }: { href: string | null; google?: string | null; className?: string; demo?: boolean; onPick?: (wallet: 'apple' | 'google') => void }) {
  const [phone, setPhone] = useState<'apple' | 'google' | null>(null), { locale } = useLocale(), button = googleButton[locale === 'en' ? 'en' : 'es'];
  // Cada teléfono ve solo su Wallet. En computadora salen los dos.
  useEffect(() => { const ua = navigator.userAgent; setPhone(/android/i.test(ua) ? 'google' : /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) ? 'apple' : null); }, []);
  const open = (e: React.MouseEvent<HTMLAnchorElement>, wallet: 'apple' | 'google') => {
    if (demo) return e.preventDefault();
    onPick?.(wallet);
    if (!isNativeApp()) return;
    e.preventDefault();
    window.open(e.currentTarget.href, '_blank');
  };
  return <>
    {href && phone !== 'google' && <a href={href} className={className} onClick={e => open(e, 'apple')}><T es="Añadir a Apple Wallet" en="Add to Apple Wallet"/></a>}
    {google && phone !== 'apple' && <a href={google} className="google-wallet-button" onClick={e => open(e, 'google')}><img src={button.src} alt={button.alt} width={button.w} height={50} /></a>}
  </>;
}
