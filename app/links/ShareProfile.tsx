'use client';

import { useState } from 'react';
import Icon from '@/components/Icon';
import styles from './links.module.css';

export default function ShareProfile({ url, png, svg }: {url: string; png: string; svg: string}) {
  const [notice, setNotice] = useState('');
  const [showUrl, setShowUrl] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Enlace copiado.');
      setShowUrl(false);
    } catch {
      setShowUrl(true);
      setNotice('Selecciona y copia el enlace.');
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Pichea Links', url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    await copy();
  }

  return <div className={styles.share}>
    <div className={styles.actions}>
      <button type="button" onClick={share}><Icon name="share" size={18} /> Compartir perfil</button>
      <button type="button" onClick={copy}>Copiar enlace</button>
    </div>
    <div className={styles.downloads} aria-label="Descargar código QR">
      <span>Descargar QR:</span>
      <a href={png} download="pichea-links.png">PNG</a>
      <a href={svg} download="pichea-links.svg">SVG</a>
    </div>
    <div className={styles.notice} role="status">{notice}</div>
    {showUrl && <input aria-label="Enlace de Pichea Links" type="url" readOnly value={url} onFocus={e => e.currentTarget.select()} />}
  </div>;
}
