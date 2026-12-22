'use client';
import { useState, useEffect } from 'react';
import { toDataURL } from 'qrcode';
import css from './digital.module.css';
type Writer = { new (): { write(data: { records: { recordType: string; data: string }[] }): Promise<void> } };
type Props = { name: string; url: string; nfc: string; vcf: string; path: string; wallet: boolean };
export function ShareMenu(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <details className={css.fold} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{props.wallet ? 'Compartir · QR y Apple Wallet' : 'Compartir · QR y NFC'}</summary>
      {open && <DigitalShare {...props} />}
    </details>
  );
}
export default function DigitalShare({ name, url, nfc, vcf, path, wallet }: Props) {
  const [offline, toggle] = useState(false),
    [note, msg] = useState(''),
    [qr, setQr] = useState(''),
    [writer, setWriter] = useState(false);
  useEffect(() => {
    setWriter('NDEFReader' in window);
    let cancelled = false;
    setQr('');
    msg('');
    toDataURL(offline ? vcf : url, { width: 900, margin: 4, errorCorrectionLevel: 'L' })
      .then((x) => {
        if (!cancelled) setQr(x);
      })
      .catch(() => {
        if (!cancelled) msg('No se pudo crear el QR. Usa el enlace.');
      });
    return () => {
      cancelled = true;
    };
  }, [offline, url, vcf]);
  const enc = encodeURIComponent(url);
  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      msg('Enlace copiado.');
    } catch {
      msg(link);
    }
  }
  async function share() {
    if (!navigator.share) return copy(url);
    try {
      await navigator.share({ title: name, url });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') await copy(url);
    }
  }
  async function write() {
    try {
      const NFC = (window as Window & { NDEFReader?: Writer }).NDEFReader;
      if (!NFC) return;
      msg('Acerca la etiqueta NFC al teléfono.');
      await new NFC().write({ records: [{ recordType: 'url', data: nfc }] });
      msg('Etiqueta grabada.');
    } catch {
      msg('No se pudo grabar. Copia el enlace NFC.');
    }
  }
  async function wallpaper() {
    const canvas = document.createElement('canvas');
    canvas.width = 1170;
    canvas.height = 2532;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.src = qr;
    await img.decode();
    ctx.fillStyle = '#111e48';
    ctx.fillRect(0, 0, 1170, 2532);
    ctx.drawImage(img, 135, 890, 900, 900);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'white';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText(name, 585, 1910, 1000);
    ctx.font = '38px sans-serif';
    ctx.fillText('PICHEA  /  Digital Card', 585, 1990);
    const a = document.createElement('a');
    a.download = 'Digital-Card-Fondo.png';
    a.href = canvas.toDataURL();
    a.click();
    msg('Usa la imagen como fondo de la pantalla bloqueada.');
  }
  return (
    <div className={css.share}>
      {qr && (
        <img
          width="248"
          height="248"
          src={qr}
          alt={offline ? 'QR con datos del contacto' : 'QR de la tarjeta en Pichea'}
        />
      )}
      <label>
        <input type="checkbox" checked={offline} onChange={(e) => toggle(e.target.checked)} /> QR sin internet
      </label>
      <small>
        {offline
          ? 'Incluye los datos actuales. Una copia guardada seguirá funcionando si desactivas la tarjeta.'
          : 'Escanea para ver la tarjeta actualizada sin instalar la app.'}
      </small>
      <button type="button" className={css.primary} onClick={share}>
        Compartir enlace
      </button>
      <small>En iPhone, elige AirDrop si está disponible.</small>
      <div className={css.grid}>
        <button onClick={() => copy(url)}>Copiar enlace</button>
        <a href={'sms:?body=' + enc}>Mensaje</a>
        <a href={'mailto:?subject=' + encodeURIComponent(name) + '&body=' + enc}>Correo</a>
        <a href={'https://wa.me/?text=' + enc}>WhatsApp</a>
        {qr && (
          <>
            <a href={qr} download="Digital-Card.png">
              Guardar QR
            </a>
            <button onClick={wallpaper}>Fondo de bloqueo</button>
          </>
        )}
        <button onClick={() => copy(nfc)}>Copiar para NFC</button>
        <a href={path + '/qr?format=svg&download=1'}>QR web en SVG</a>
      </div>
      {writer && (
        <button
          onClick={() => {
            if (confirm('¿Grabar el enlace y reemplazar el contenido de la etiqueta NFC?')) void write();
          }}
        >
          Grabar etiqueta NFC
        </button>
      )}
      {wallet && (
        <a className={css.primary} href={path + '/wallet'}>
          Añadir a Apple Wallet
        </a>
      )}
      <span role="status">{note}</span>
    </div>
  );
}
