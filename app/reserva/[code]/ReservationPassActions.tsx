'use client';

import { useState } from 'react';
import { T, useLocale } from '@/components/I18n';
import styles from './reservation-pass.module.css';

export default function ReservationPassActions({ code, qr }: { code: string; qr: string }) {
  const { locale } = useLocale();
  const [feedback, setFeedback] = useState<'copied' | 'copy-failed' | 'download'>();

  const spanish = locale === 'es';
  const subject = spanish ? 'Pase de reservación de Pichea' : 'Pichea reservation pass';
  const message = spanish ? `Código de confirmación de Pichea: ${code}` : `Pichea confirmation code: ${code}`;

  async function sharePass() {
    setFeedback(undefined);
    try {
      const bytes = Uint8Array.from(atob(qr.slice(qr.indexOf(',') + 1)), (char) => char.charCodeAt(0));
      const file = new File([bytes], 'pichea-reserva.png', { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: subject, files: [file] });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
    setFeedback('download');
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setFeedback('copied');
    } catch {
      setFeedback('copy-failed');
    }
  }

  return (
    <div className={styles.actions}>
      <div className={styles.buttons}>
        <button className={styles.primary} type="button" onClick={sharePass}><T es="Compartir QR" en="Share QR" /></button>
        <a href={qr} download="pichea-reserva.png"><T es="Guardar QR" en="Save QR" /></a>
        <a href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`}><T es="Correo" en="Email" /></a>
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <button type="button" onClick={copyCode}><T es="Copiar código" en="Copy code" /></button>
      </div>
      <p className={styles.notice}>
        <T es="Correo y WhatsApp abren un mensaje con el código, sin adjuntar la imagen. Comparte solo con quien deba usar la reserva." en="Email and WhatsApp open a message with the code, without attaching the image. Share only with someone who should use the reservation." />
      </p>
      <div className={styles.feedback} role="status" aria-live="polite">
        {feedback === 'copied' && <T es="Código copiado." en="Code copied." />}
        {feedback === 'copy-failed' && <T es="No se pudo copiar. Puedes seleccionar el código arriba." en="Couldn't copy. You can select the code above." />}
        {feedback === 'download' && <T es="Este navegador no permite compartir la imagen directamente. Usa «Guardar QR» para adjuntarla." en="This browser can't share the image directly. Use “Save QR” to attach it." />}
      </div>
    </div>
  );
}

