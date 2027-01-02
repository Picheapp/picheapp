'use client';
import { useMemo, useState } from 'react';
import CardFinish from '@/components/connect/CardFinish';
import { presets } from '@/lib/card-presets';
import CardView, { type CardData } from '@/components/connect/CardView';
import { emptyProfile, type ProfileData } from '@/lib/connect-profile';
import css from './tarjeta.module.css';

const colors: [string, string][] = [['#0f5c5c', 'Verde azul'], ['#a3182b', 'Rojo vino'], ['#17305e', 'Azul marino'], ['#c2410c', 'Naranja'], ['#f4c430', 'Amarillo'], ['#111111', 'Negro']];
const backs: [ProfileData['background'], string][] = [['light', 'Blanco'], ['dark', 'Oscuro'], ['color', 'Tu color']];
const links = [['menu', 'Ver el menú', 'https://example.com/menu', false], ['order', 'Ordenar para recoger', 'https://example.com/orden', false], ['ig', 'Instagram', 'https://instagram.com/example', false], ['fb', 'Facebook', 'https://facebook.com/example', false], ['tt', 'TikTok', 'https://tiktok.com/@example', false]] as const;
export const sample: CardData = {
  id: null, name: 'Ana Pérez', role: 'Dueña', company: 'Café La Ceiba', logo: null, avatar: '/tarjeta-digital/perfil.jpg', cover: '/tarjeta-digital/cubierta.jpg', color: '#0f5c5c',
  phone: '+17875550102', whatsapp: '+17875550102', email: 'ana@example.com', qr: '/tarjeta-digital/qr.svg', contact: '#', wallet: '#', google: null, share: null, business: null,
  booking: { es: 'Agendar cita', en: 'Book now', href: null, schedule: { days: [1, 2, 3, 4, 5, 6], start_min: 540, end_min: 1020, slot_min: 60 } },
  profile: { ...emptyProfile, bio: 'Café de Puerto Rico, tostado aquí. Catas privadas y desayunos para grupos.', links: links.map(([id, label, href, featured]) => ({ id, label, href, featured, on: true })) },
};
export default function Demo({ children, google = false }: { children: React.ReactNode; google?: boolean }) {
  const [name, setName] = useState(''), [color, setColor] = useState(sample.color), [background, setBack] = useState<ProfileData['background']>('light');
  const [hologram, setHologram] = useState(false);
  const [example,choose]=useState(0);
  const [role,first,second]=presets[example];
  const mine = name.trim(), card = useMemo<CardData>(() => ({ ...sample, color, google: google ? '#' : null, company: mine || (example?'Tu negocio':sample.company), role:example?role:sample.role, cover:example?null:sample.cover,
    profile: { ...sample.profile, background, hologram, bio:example?'':sample.profile.bio,links:sample.profile.links.map((l,i)=>i<2?{...l,label:i===0?first:second}:l) } }), [mine, color, background, hologram, google,example,role,first,second]);
  return <>
    <div className={css.copy}>{children}</div>
    <div className={css.stage}>
      <CardFinish hologram={hologram} onChange={setHologram} />
      <div className={css.phone}><div className={css.screen} tabIndex={0} role="region" aria-label="Demo de la tarjeta"><CardView card={card} demo /></div></div>
      <p className={css.small}>{hologram ? 'Inclina el celular o desliza el dedo sobre la portada para mover el reflejo.' : 'Ejemplo interactivo. Prueba el botón de cita sin enviar datos. Los pases de Wallet se añaden desde Connect.'}</p></div>
    <div className={css.try}><h2 className={css.tryTitle}>Pruébala con tu marca</h2><label>Ejemplo por profesión<select value={example} onChange={e=>{const n=Number(e.target.value);choose(n);setColor(presets[n][3]);}}>{presets.map(([label],i)=><option key={label} value={i}>{label}</option>)}</select></label><label>Pruébala con tu negocio<input value={name} onChange={e => setName(e.target.value)} maxLength={40} placeholder="Nombre de tu negocio" /></label>
        <div className={css.swatches} role="group" aria-label="Color">{colors.map(([c, label]) => <button key={c} type="button" style={{ background: c }} aria-label={label} aria-pressed={color === c} onClick={() => setColor(c)} />)}</div>
        <div className={css.backs} role="group" aria-label="Fondo">{backs.map(([v, label]) => <button key={v} type="button" aria-pressed={background === v} onClick={() => setBack(v)}>{label}</button>)}</div></div>
  </>;
}
