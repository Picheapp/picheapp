'use client';
import { useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { LOGO_MAX, PHOTO_MAX, luminance, mix, nameSize, palette } from '@/lib/connect-brand';
import css from './CardBrandEditor.module.css';

type Props = {
  action: (f: FormData) => void | Promise<void>; listingId: string; company: string;
  person: { name: string; role: string | null; phone: string | null; email: string | null } | null;
  qr?: string | null; button?: string | null;
  brand: { color: string; logoBg: string | null; mode: 'logo' | 'photo'; logo: string | null; photo: string | null };
};
const swatches: [string, string][] = [['#111111', 'Negro'], ['#5b2d16', 'Marrón'], ['#17305e', 'Azul marino'], ['#0b6fb8', 'Azul'], ['#a3182b', 'Rojo vino'], ['#c2410c', 'Naranja'], ['#0f6b4f', 'Verde'], ['#f4c430', 'Amarillo'], ['#f3eee6', 'Crema']];
const toHex = (a: number[]) => '#' + a.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

// Achica la imagen en el teléfono hasta que pese menos que el límite del servidor.
async function shrink(file: File, max: number, limit: number, type: 'image/png' | 'image/jpeg') {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (let side = max; side >= 120; side = Math.round(side * .75)) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, type, .85));
      if (blob && blob.size <= limit) return { canvas, blob };
    }
    throw new Error('too large');
  } finally { URL.revokeObjectURL(url); }
}
// Si el logo trae fondo sólido se usa ese mismo color. Si es transparente, uno que contraste con el logo.
function pickColor(canvas: HTMLCanvasElement): { color: string; solid: boolean } {
  const { width: w, height: h } = canvas, d = canvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const at = (x: number, y: number) => [...d.slice((y * w + x) * 4, (y * w + x) * 4 + 4)];
  const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)], a = corners[0];
  if (corners.every(p => p[3] > 250 && Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) < 24)) return { color: toHex(a), solid: true };
  const groups = new Map<string, { n: number; sum: number[]; weight: number }>();
  for (let i = 0; i < d.length; i += 16) {
    if (d[i + 3] < 200) continue;
    const c = [d[i], d[i + 1], d[i + 2]], key = c.map(v => v >> 5).join();
    const g = groups.get(key) ?? { n: 0, sum: [0, 0, 0], weight: 0 };
    g.n++; c.forEach((v, j) => { g.sum[j] += v; }); g.weight += (Math.max(...c) - Math.min(...c)) / 255 + .03;
    groups.set(key, g);
  }
  const best = [...groups.values()].sort((x, y) => y.weight - x.weight)[0];
  if (!best) return { color: '#111111', solid: false };
  const main = toHex(best.sum.map(v => v / best.n));
  return { color: luminance(main) > .18 ? mix(main, 0, .72) : mix(main, 255, .85), solid: false };
}
function Save({ ready }: { ready: boolean }) {
  const { pending } = useFormStatus();
  return <button type="submit" className="cta" disabled={pending || !ready}>{pending ? 'Guardando…' : 'Guardar diseño'}</button>;
}

export default function CardBrandEditor({ action, listingId, company, person, qr, button, brand }: Props) {
  const [look, setLook] = useState(brand), [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const files = useRef<{ logo?: Blob; photo?: Blob }>({});
  const p = palette(look.color, look.logoBg), photo = look.mode === 'photo' && look.photo;
  const name = person?.name || 'Tu nombre';
  async function choose(kind: 'logo' | 'photo', input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const { canvas, blob } = await shrink(file, kind === 'logo' ? 600 : 1125, kind === 'logo' ? LOGO_MAX : PHOTO_MAX, kind === 'logo' ? 'image/png' : 'image/jpeg');
      files.current[kind] = blob;
      if (kind === 'logo') {
        const { color, solid } = pickColor(canvas);
        setLook(l => ({ ...l, logo: canvas.toDataURL('image/png'), color, logoBg: solid ? color : null }));
        setNote({ text: solid ? 'Tu logo tiene fondo de color, así que la tarjeta usa ese mismo color.' : 'Escogimos un color que combina con tu logo. Puedes cambiarlo.' });
      } else {
        setLook(l => ({ ...l, photo: canvas.toDataURL('image/jpeg', .85), mode: 'photo' }));
        setNote({ text: 'La foto se recorta al centro y se oscurece un poco para que el nombre se lea.' });
      }
    } catch { setNote({ text: 'No pudimos abrir esa imagen. Usa PNG o JPG.', bad: true }); }
  }
  function submit(f: FormData) {
    if (files.current.logo) f.set('logo', files.current.logo, 'logo.png');
    if (files.current.photo) f.set('photo', files.current.photo, 'foto.jpg');
    return action(f);
  }
  const web = { background: p.bg, color: p.fg };
  const ready = Boolean(look.logo && (look.mode === 'logo' || look.photo));
  return <form action={submit} className={css.wrap}>
    <input type="hidden" name="listing_id" value={listingId} /><input type="hidden" name="color" value={look.color} /><input type="hidden" name="logo_bg" value={look.logoBg ?? ''} />
    <div className={css.card} style={{ background: p.bg, color: p.fg }} role="img" aria-label={'Vista previa de la tarjeta de ' + name}>
      <div className={css.head}>{look.logo && <img src={look.logo} alt="" />}<b>{company}</b></div>
      <div className={css.strip} style={{ background: `linear-gradient(90deg, ${p.bg}, ${p.end})`, color: photo ? '#fff' : p.fg }}>
        {photo ? <><img className={css.photo} src={photo} alt="" /><div className={css.shade} /></> : look.logo && <img className={css.big} src={look.logo} alt="" />}
        <div className={css.name} style={{ fontSize: Math.round(nameSize(name) * .9) }}>{name}{person?.role && <small>{person.role}</small>}</div>
      </div>
      <div className={css.fields}>
        {person?.phone && <div><small style={{ color: p.label }}>TELÉFONO</small><span>{person.phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3')}</span></div>}
        {person?.email && <div><small style={{ color: p.label }}>EMAIL</small><span>{person.email}</span></div>}
      </div>
      <div className={css.qr}>{qr ? <img src={qr} alt="" /> : 'Código QR'}</div>
    </div>
    <div className={css.controls}>
      <div><h3>Logo</h3><label className={css.file}>{look.logo ? 'Cambiar logo' : 'Subir logo'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => choose('logo', e.currentTarget)} /></label>
        <p className={css.hint}>Mejor en PNG con fondo transparente.</p></div>
      <div><h3>Color</h3><div className={css.row}>
        {swatches.map(([c, label]) => <button key={c} type="button" className={css.swatch} style={{ background: c }} aria-label={label} aria-pressed={look.color === c} onClick={() => setLook(l => ({ ...l, color: c }))} />)}
        <input type="color" className={css.picker} aria-label="Otro color" value={look.color} onChange={e => { const color = e.target.value; setLook(l => ({ ...l, color })); }} /></div>
        <p className={css.hint}>El texto cambia a blanco o negro para que siempre se lea.</p></div>
      <div><h3>Franja</h3><div className={css.row}>
        {([['logo', 'Logo grande'], ['photo', 'Foto del local']] as const).map(([v, label]) => <label key={v} className={css.mode}><input type="radio" name="strip_mode" value={v} checked={look.mode === v} onChange={() => setLook(l => ({ ...l, mode: v }))} />{label}</label>)}</div>
        <label className={css.file}>{look.photo ? 'Cambiar foto' : 'Subir foto'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => choose('photo', e.currentTarget)} /></label></div>
      {button && <div><h3>Botón en tu tarjeta web</h3><span className={css.web} style={web}>{button}</span></div>}
      <p role="status" className={css.hint + (note?.bad ? ' ' + css.bad : '')} style={{ margin: 0 }}>{note?.text ?? (ready ? '' : look.logo ? 'Sube una foto o escoge la franja con logo.' : 'Sube tu logo para empezar.')}</p>
      <div><Save ready={ready} /><p className={css.hint}>Sale en las tarjetas de todo tu equipo. Los pases ya guardados en Wallet no cambian: hay que añadirlos otra vez.</p></div>
    </div>
  </form>;
}
