'use client';
import { useState, type ReactNode } from 'react';
import { T, useLocale } from '@/components/I18n';
import WalletLink from '@/components/WalletLink';
import { palette } from '@/lib/connect-brand';
import { network, youtubeId, type ProfileData, type Schedule } from '@/lib/connect-profile';
import BookingSheet from './BookingSheet';
import css from './card.module.css';

export type CardData = {
  example?: boolean;
  id: string | null; name: string; role: string | null; company: string; logo: string | null; avatar: string | null; cover: string | null;
  color: string; phone: string | null; whatsapp: string | null; email: string | null; profile: ProfileData;
  booking: { es: string; en: string; href: string | null; schedule: Schedule | null } | null;
  qr: string | null; contact: string | null; wallet: string | null; google: string | null; share: string | null; business: string | null;
};
const paths = {
  phone: 'M6.6 3.5 9 3l2 5-2.3 1.7a14 14 0 0 0 5.6 5.6L16 13l5 2-.5 2.4a3 3 0 0 1-3.2 2.4C10.4 19.2 4.8 13.6 4.2 6.7A3 3 0 0 1 6.6 3.5Z',
  chat: 'M12 3.5a8.5 8.5 0 0 0-7.4 12.7L3.5 20.5l4.4-1.1A8.5 8.5 0 1 0 12 3.5Z', mail: 'M3.5 6h17v12h-17zM4 6.5l8 6.5 8-6.5',
  share: 'M12 15V4M8 7.5 12 3.5l4 4M5 12v8h14v-8', calendar: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8',
};
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

// Only direct Google review links explicitly entered by the business get this label.
export function isGoogleReview(href: string): boolean {
  try {
    const u = new URL(href);
    if (u.protocol !== 'https:') return false;
    return (u.hostname === 'search.google.com' && u.pathname === '/local/writereview' && Boolean(u.searchParams.get('placeid'))) ||
      (u.hostname === 'g.page' && /^\/r\/[^/]+\/review\/?$/.test(u.pathname));
  } catch { return false; }
}
export default function CardView({ card, demo = false, start = false }: { card: CardData; demo?: boolean; start?: boolean }) {
  const [open, setOpen] = useState(start && Boolean(card.booking?.schedule)), [copied, setCopied] = useState(false), [play, setPlay] = useState<string | null>(null), { locale } = useLocale();
  const { profile: p } = card, look = palette(card.color), dark = p.background === 'dark' || (p.background === 'color' && look.fg === '#ffffff');
  const page = p.background === 'light' ? '#ffffff' : p.background === 'dark' ? '#111215' : look.bg;
  const ink = dark ? '#ffffff' : '#151a23', on = p.links.filter(l => l.on), socials = on.filter(l => network(l.href)), links = on.filter(l => !network(l.href));
  // El color del negocio puede perderse contra un fondo igual: ahí el botón se invierte.
  const main = p.background === 'color' ? { background: look.fg, color: look.bg } : dark && look.fg === '#ffffff' ? { background: '#ffffff', color: '#111215' } : { background: look.bg, color: look.fg, outline: look.fg === '#000000' ? '1px solid #0003' : undefined };
  const track = (item: string) => { if (card.id && !demo) try { navigator.sendBeacon('/connect/c/' + card.id + '/hit', item); } catch {} };
  const stop = (e: React.MouseEvent) => { if (demo) e.preventDefault(); };
  async function share() {
    track('share');
    if (demo || !card.share) return;
    try {
      if (navigator.share) return void await navigator.share({ title: card.name, url: card.share });
      await navigator.clipboard.writeText(card.share); setCopied(true); setTimeout(() => setCopied(false), 2000);
    } catch {}
  }
  const quick = (key: 'phone' | 'chat' | 'mail', href: string, es: string, en: string): ReactNode => <a key={key} href={href} onClick={e => { stop(e); track(key); }}><i><Icon d={paths[key]} /></i><T es={es} en={en} /></a>;
  // El reflejo sigue el dedo o el mouse; sin tocar, pasa solo cada varios segundos.
  const light = (e: React.PointerEvent<HTMLElement>) => { const b = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--x', ((e.clientX - b.left) / b.width * 100).toFixed(1) + '%'); };
  return <article className={css.card} data-shape={p.shape} data-shine={p.shine || undefined} onPointerMove={p.shine ? light : undefined} style={{ background: page, color: ink, '--line': dark ? '#ffffff33' : '#d5d9e0', '--soft': dark ? '#ffffff1f' : '#f1f3f6', '--muted': dark ? '#e3e5ea' : '#4a5363', '--brand': look.bg } as React.CSSProperties} aria-label={card.name}>
    <div className={css.cover} style={{ background: `linear-gradient(115deg, ${look.bg}, ${look.end})` }}>{card.cover ? <img src={card.cover} alt="" /> : card.logo && card.avatar && <img className={css.mark} src={card.logo} alt="" />}</div>
    <div className={css.who}>
      <div className={css.avatar} style={{ borderColor: page, background: look.end, color: look.fg }}>{card.avatar ? <img src={card.avatar} alt={card.name} /> : card.logo ? <img src={card.logo} alt={card.company} /> : <span aria-hidden="true">{card.name.trim()[0]?.toUpperCase()}</span>}</div>
      <h1>{card.name}</h1>
      <p className={css.role}>{card.role && card.role !== card.company ? <>{card.role}<br /></> : null}<b>{card.company !== card.name ? card.company : ''}</b></p>
      {p.bio && <p className={css.bio}>{p.bio}</p>}
    </div>
    {card.contact && <div className={css.contactBlock}><a className={css.main} style={main} href={card.contact} onClick={e => { stop(e); track('contact'); }}><Icon d="M16 21H3v-2a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4zM13.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM20 8v6m-3-3h6" /><T es="Guardar contacto" en="Save contact" /></a></div>}
    <nav className={css.quick} aria-label={locale === 'en' ? 'Contact' : 'Contacto'}>
      {card.phone && quick('phone', 'tel:' + card.phone, 'Llamar', 'Call')}
      {card.whatsapp && quick('chat', 'https://wa.me/' + card.whatsapp.replace(/\D/g, ''), 'WhatsApp', 'WhatsApp')}
      {card.email && quick('mail', 'mailto:' + card.email, 'Email', 'Email')}
      <button type="button" onClick={share}><i><Icon d={paths.share} /></i>{copied ? <T es="Copiado" en="Copied" /> : <T es="Compartir" en="Share" />}</button>
    </nav>
    <div className={css.stack}>
      {card.booking && (card.booking.schedule
        ? <button type="button" className={css.main} style={main} onClick={() => { track('booking'); setOpen(true); }}><Icon d={paths.calendar} /><T es={card.booking.es} en={card.booking.en} /></button>
        : card.booking.href && <a className={css.main} style={main} href={card.booking.href} onClick={e => { stop(e); track('booking'); }}><Icon d={paths.calendar} /><T es={card.booking.es} en={card.booking.en} /></a>)}
      {links.map(l => { const video = youtubeId(l.href);
        return video ? <div key={l.id} className={css.video}>{play === l.id ? <iframe src={'https://www.youtube-nocookie.com/embed/' + video + '?autoplay=1'} title={l.label} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
          : <button type="button" onClick={() => { track(l.id); setPlay(l.id); }} style={{ backgroundImage: `url(https://i.ytimg.com/vi/${video}/hqdefault.jpg)` }}><span>▶</span><b>{l.label}</b></button>}</div>
          : <a key={l.id} href={l.href} target={demo ? undefined : '_blank'} rel="noreferrer" className={css.link} style={l.featured ? { ...main, borderColor: 'transparent' } : undefined} onClick={e => { stop(e); track(l.id); }}>{isGoogleReview(l.href) ? <T es="Dejar una reseña en Google" en="Leave a Google review" /> : l.label}</a>; })}
      {socials.length > 0 && <div className={css.socials}>{socials.map(l => <a key={l.id} href={l.href} target={demo ? undefined : '_blank'} rel="noreferrer" onClick={e => { stop(e); track(l.id); }}>{network(l.href)}</a>)}</div>}
      {demo && <div className={css.save}><WalletLink href={card.wallet} google={card.google} className={css.wallet} demo onPick={track} /></div>}
    </div>
    {card.example && <nav className={css.examples} aria-label={locale === 'en' ? 'Explore Pichea' : 'Explora Pichea'}>
      <span><T es="Enlaces de ejemplo" en="Example links" /></span>
      <a className={css.link} href="/links"><T es="Redes y enlaces de Pichea" en="Pichea links and socials" /><span aria-hidden="true">↗</span></a>
      <a className={css.link} href="/tarjeta-digital"><T es="Ver qué incluye la tarjeta digital" en="Explore digital card features" /><span aria-hidden="true">↗</span></a>
      <a className={css.link} href="/mapa"><T es="Explorar el mapa de negocios" en="Explore the business map" /><span aria-hidden="true">↗</span></a>
    </nav>}
    {card.qr && <figure className={css.qr}><img src={card.qr} alt={locale === 'en' ? 'QR code for this card' : 'Código QR de esta tarjeta'} width={200} height={200} /><figcaption><T es="Escanea para abrir esta tarjeta" en="Scan to open this card" /></figcaption></figure>}
    <footer className={css.foot}>{card.business && <a href={card.business} onClick={stop}><T es="Ver negocio en Pichea" en="View business on Pichea" /></a>}<a href="/tarjeta-digital" onClick={stop}><T es="Hecho con Pichea" en="Made with Pichea" /></a></footer>
    {open && card.booking?.schedule && <BookingSheet cardId={demo ? null : card.id} schedule={card.booking.schedule} title={locale === 'en' ? card.booking.en : card.booking.es} color={{ background: look.bg, color: look.fg }} onClose={() => setOpen(false)} />}
  </article>;
}
