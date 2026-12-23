'use client';
import { T } from '@/components/I18n';
import { isNativeApp } from '@/components/PushToggle';

// Safari abre el pase directo. El visor dentro de la app de Pichea no puede, así que ahí se abre en Safari.
export default function WalletLink({ href, className }: { href: string; className?: string }) {
  return <a href={href} className={className} onClick={e => {
    if (!isNativeApp()) return;
    e.preventDefault();
    window.open(new URL(href, window.location.origin).href, '_blank');
  }}><T es="Añadir a Apple Wallet" en="Add to Apple Wallet"/></a>;
}
