'use client';

import { useState } from 'react';
import Icon from '@/components/Icon';
import styles from './share.module.css';

export default function NewsShare({ title, url }: { title: string; url: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle');

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus('copied');
    } catch {
      setStatus('manual');
    }
  }

  async function share() {
    setStatus('idle');
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
      }
    }
    await copy();
  }

  return (
    <div role="group" aria-label="Compartir noticia">
      <div className={styles.actions}>
        <button className={styles.primary} type="button" onClick={share}>
          <Icon name="share" size={19} /> Compartir
        </button>
        <a className={styles.facebook} aria-label="Compartir en Facebook" title="Facebook"
          href={'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url)}
          target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M14 22v-9h3l.5-3.6H14V7.1c0-1.1.3-1.8 1.8-1.8h1.9V2.1C17.4 2 16.2 2 14.9 2c-2.9 0-4.8 1.7-4.8 4.9v2.5H7V13h3.1v9z"/>
          </svg>
        </a>
        <a className={styles.whatsapp} aria-label="Compartir por WhatsApp" title="WhatsApp"
          href={'https://wa.me/?text=' + encodeURIComponent(title + '\n' + url)}
          target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path fill="none" stroke="currentColor" strokeWidth="1.8" d="M3 21l1.3-4.6A9.3 9.3 0 1 1 8 19.9L3 21Z"/>
            <path d="M8 7c.4-.4 1.2-.4 1.5.1l1.1 2.5c.2.6-.5 1.2-1 1.7.9 1.6 1.9 2.5 3.6 3.2.6-.5 1-1.5 1.6-1.4l2.5 1.2c.4.3.2 1.3-.2 1.9-.6.9-1.9 1.4-3.3 1-3.7-1-7.2-5-7.1-7.6A3.6 3.6 0 0 1 8 7Z"/>
          </svg>
        </a>
        <button type="button" className={styles.copy} aria-label="Copiar enlace" title="Copiar enlace" onClick={copy}>
          {status === 'copied' ? <Icon name="check" /> : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
              <rect x="8" y="8" width="12" height="13" rx="2.5"/><path d="M5 16a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2"/>
            </svg>
          )}
        </button>
      </div>
      <div role="status" className={styles.feedback}>
        {status === 'copied' && 'Enlace copiado'}
        {status === 'manual' && (
          <label>Selecciona y copia el enlace
            <input readOnly value={url} onFocus={event => event.currentTarget.select()} />
          </label>
        )}
      </div>
    </div>
  );
}
