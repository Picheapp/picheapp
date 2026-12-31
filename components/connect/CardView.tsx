'use client';
import { useState, type ReactNode } from 'react';
import { T, useLocale } from '@/components/I18n';
import WalletLink from '@/components/WalletLink';
import { palette } from '@/lib/connect-brand';
import { network, youtubeId, type ProfileData, type Schedule } from '@/lib/connect-profile';
import ActionIcon from './ActionIcon';
import BookingSheet from './BookingSheet';
import css from './card.module.css';
import Hologram from './Hologram';
import CardContactForm from './CardContactForm';

export type CardData = {
  gallery?: (string | null)[];
  id: string | null; name: string; role: string | null; company: string; logo: string | null; avatar: string | null; cover: string | null;
  color: string; phone: string | null; whatsapp: string | null; email: string | null; profile: ProfileData;
  booking: { es: string; en: string; href: string | null; schedule: Schedule | null } | null;
  qr: string | null; contact: string | null; wallet: string | null; google: string | null; share: string | null; business: string | null;
};
const paths = {
  calendar: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8',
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
  const ink = dark ? '#ffffff' : '#151a23', on = p.links.filter(l => l.on), socials = on.filter(l => network(l.href)), links = on.filter(l => !network(l.href) || youtubeId(l.href));
  const button = palette(p.buttonColor || card.color);
  const main = { background: button.bg, color: button.fg, border: '1px solid ' + ink + '66' };
  // Con cita, "Guardar contacto" va como segundo botón (borde) para que no compitan.
  const booked = Boolean(card.booking && (card.booking.schedule || card.booking.href));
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
  const quick = (key: 'phone' | 'chat' | 'mail', href: string, es: string, en: string): ReactNode => <a key={key} href={href} onClick={e => { stop(e); track(key); }}><ActionIcon name={key} /><T es={es} en={en} /></a>;
  // El reflejo sigue el dedo o el mouse; sin tocar, pasa solo cada varios segundos.
  const light = (e: React.PointerEvent<HTMLElement>) => { const b = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--x', ((e.clientX - b.left) / b.width * 100).toFixed(1) + '%'); };
  const shine = p.shine && !p.hologram;
  const identity = <>
    <div className={css.cover} data-art={card.cover ? undefined : ''} style={{ background: `linear-gradient(115deg, ${look.bg}, ${look.end})` }}>{card.cover ? <img src={card.cover} alt="" />
      // Sin portada: ondas suaves alrededor de la foto, para que la franja no quede vacía.
      : <><i className={css.waves} aria-hidden="true" />{card.logo && card.avatar && <img className={css.mark} src={card.logo} alt="" />}</>}</div>
    <div className={css.who}>
      <div className={css.avatar} style={{ borderColor: page, background: look.end, color: look.fg }}>{card.avatar ? <img src={card.avatar} alt={card.name} /> : card.logo ? <img src={card.logo} alt={card.company} /> : <span aria-hidden="true">{card.name.trim()[0]?.toUpperCase()}</span>}</div>
      <h1>{card.name}</h1>
      <p className={css.role}>{card.role && card.role !== card.company ? <>{card.role}<br /></> : null}<b>{card.company !== card.name ? card.company : ''}</b></p>
      {p.bio && <p className={css.bio}>{p.bio}</p>}
    </div>
  </>;
  return <article className={css.card} data-shape={p.shape} data-shine={shine || undefined} onPointerMove={shine ? light : undefined} style={{ background: page, color: ink, '--line': dark ? '#ffffff33' : '#d5d9e0', '--soft': dark ? '#ffffff1f' : '#f1f3f6', '--muted': dark ? '#e3e5ea' : '#4a5363' } as React.CSSProperties} aria-label={card.name}>
    {p.hologram ? <Hologram background={page}>{identity}</Hologram> : identity}
    {(card.booking || card.contact) && <div className={css.primary}>
      {card.booking && (card.booking.schedule
        ? <button type="button" className={css.main} style={main} onClick={() => { track('booking'); setOpen(true); }}><Icon d={paths.calendar} /><T es={card.booking.es} en={card.booking.en} /></button>
        : card.booking.href && <a className={css.main} style={main} href={card.booking.href} onClick={e => { stop(e); track('booking'); }}><Icon d={paths.calendar} /><T es={card.booking.es} en={card.booking.en} /></a>)}
      {card.contact && <a className={booked ? css.main + ' ' + css.second : css.main} style={booked ? undefined : main} href={card.contact} onClick={e => { stop(e); track('contact'); }}><Icon d="M16 21H3v-2a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4zM13.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM20 8v6m-3-3h6" /><T es="Guardar contacto" en="Save contact" /></a>}
    </div>}
    <nav className={css.quick} aria-label={locale === 'en' ? 'Contact' : 'Contacto'}>
      {card.phone && quick('phone', 'tel:' + card.phone, 'Llamar', 'Call')}
      {card.whatsapp && quick('chat', 'https://wa.me/' + card.whatsapp.replace(/\D/g, ''), 'WhatsApp', 'WhatsApp')}
      {card.email && quick('mail', 'mailto:' + card.email, 'Email', 'Email')}
      <button type="button" onClick={share}><ActionIcon name="share" />{copied ? <T es="Copiado" en="Copied" /> : <T es="Compartir" en="Share" />}</button>
      {socials.map(l => {
        const name = network(l.href)!;
        return <a key={'social-' + l.id} href={l.href} target={demo ? undefined : '_blank'} rel="noreferrer"
          aria-label={name + ' · ' + l.label} onClick={e => { stop(e); track(l.id); }}>
          <ActionIcon name={name} />{socials.some(other => other !== l && network(other.href) === name) ? l.label : name}
        </a>;
      })}
    </nav>
    {(links.length > 0 || demo) && <div className={css.stack}>
      {links.map(l => { const video = youtubeId(l.href);
        return video ? <div key={l.id} className={css.video}>{play === l.id ? <iframe src={'https://www.youtube-nocookie.com/embed/' + video + '?autoplay=1'} title={l.label} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
          : <button type="button" onClick={() => { track(l.id); setPlay(l.id); }} style={{ backgroundImage: `url(https://i.ytimg.com/vi/${video}/hqdefault.jpg)` }}><span>▶</span><b>{l.label}</b></button>}</div>
          : <a key={l.id} href={l.href} target={demo ? undefined : '_blank'} rel="noreferrer" className={css.link} style={l.featured ? { ...main, borderColor: 'transparent' } : undefined} onClick={e => { stop(e); track(l.id); }}>
              <ActionIcon name={/\bmen[uú]|\bcarta\b/i.test(l.label) ? 'menu' : /servic/i.test(l.label) ? 'services' : 'link'} />
              <span>{isGoogleReview(l.href) ? <T es="Dejar una reseña en Google" en="Leave a Google review" /> : l.label}</span><span aria-hidden="true">↗</span></a>; })}
      {demo && <div className={css.save}><WalletLink href={card.wallet} google={card.google} className={css.wallet} demo onPick={track} /></div>}
    </div>}
    {card.gallery?.some(Boolean) && <section className={css.gallery} aria-label="Galería de fotos"><h2><T es="Galería de fotos" en="Photo gallery" /></h2>
      <div>{card.gallery.map((photo,i)=>photo&&<a href={photo} target="_blank" rel="noreferrer" key={i} onClick={stop}><img src={photo} alt={(locale==='en'?'Gallery photo ':'Foto de galería ')+(i+1)} loading="lazy" width="320" height="240" style={{display:'block',width:'100%',height:'auto',aspectRatio:'4 / 3',objectFit:'cover',borderRadius:10}} /></a>)}</div></section>}
    {p.capture && card.id && !demo && <CardContactForm cardId={card.id} business={card.company} english={locale==='en'} />}
    {card.qr && <figure className={css.qr}><img src={card.qr} alt={locale === 'en' ? 'QR code for this card' : 'Código QR de esta tarjeta'} width={200} height={200} /><figcaption><T es="Escanea para abrir esta tarjeta" en="Scan to open this card" /></figcaption></figure>}
    <footer className={css.foot}>{card.business && <a href={card.business} onClick={stop}><T es="Ver negocio en Pichea" en="View business on Pichea" /></a>}<a href="/tarjeta-digital" onClick={stop}><T es="Hecho con Pichea" en="Made with Pichea" /></a></footer>
    {open && card.booking?.schedule && <BookingSheet cardId={demo ? null : card.id} schedule={card.booking.schedule} title={locale === 'en' ? card.booking.en : card.booking.es} color={{ background: look.bg, color: look.fg }} onClose={() => setOpen(false)} />}
  </article>;
}
