'use client';
import { useState } from 'react';
import css from './panel.module.css';

// Botones rápidos de cada tarjeta en el panel: copiar el enlace, mandarlo por WhatsApp o copiar el enlace NFC.
export default function CardShare({ url, nfc, name }: { url: string; nfc: string; name: string }) {
  const [done, setDone] = useState<string | null>(null);
  const copy = async (text: string, what: string) => {
    try { await navigator.clipboard.writeText(text); setDone(what); setTimeout(() => setDone(null), 2000); } catch { window.prompt('Copia el enlace:', text); }
  };
  const share = async () => {
    try { if (navigator.share) return void await navigator.share({ title: name, url }); } catch { return; }
    window.open('https://wa.me/?text=' + encodeURIComponent(name + ': ' + url), '_blank', 'noopener');
  };
  return <>
    <button type="button" className={css.btn} onClick={() => copy(url, 'link')}>{done === 'link' ? 'Copiado ✓' : 'Copiar enlace'}</button>
    <button type="button" className={css.btn} onClick={share}>Compartir</button>
    <button type="button" className={css.btn} onClick={() => copy(nfc, 'nfc')}>{done === 'nfc' ? 'Copiado ✓' : 'Enlace NFC'}</button>
  </>;
}
