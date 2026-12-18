'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { mobileAccount } from '@/lib/mobile-account';
import Icon, { type IconName } from './Icon';
import { LanguageToggle, T, useLocale } from './I18n';
import ThemeToggle from './ThemeToggle';

const groups: { es: string; en: string; links: { href: string; es: string; en: string; icon: IconName }[] }[] = [
  { es: 'Explorar', en: 'Explore', links: [
    { href: '/', es: 'Inicio', en: 'Home', icon: 'home' },
    { href: '/explorar', es: 'Categorías', en: 'Categories', icon: 'grid' },
    { href: '/mapa', es: 'Mapa', en: 'Map', icon: 'pin' },
    { href: '/radar', es: 'Pichea Radar', en: 'Pichea Radar', icon: 'globe' },
    { href: '/trip', es: 'Pichea Trip', en: 'Pichea Trip', icon: 'route' },
    { href: '/eventos', es: 'Eventos y conciertos', en: 'Events & concerts', icon: 'star' },
    { href: '/ofertas', es: 'Ofertas', en: 'Offers', icon: 'bag' },
    { href: '/tv', es: 'Pichea TV', en: 'Pichea TV', icon: 'grid' },
  ] },
  { es: 'Comprar y vender', en: 'Buy & sell', links: [
    { href: '/market', es: 'Market', en: 'Market', icon: 'bag' },
    { href: '/clasificados', es: 'Clasificados', en: 'Classifieds', icon: 'grid' },
    { href: '/tareas', es: 'Servicios', en: 'Services', icon: 'check' },
    { href: '/publicar', es: 'Publicar', en: 'Publish', icon: 'plus' },
    { href: '/panel', es: 'Mi negocio', en: 'My business', icon: 'grid' },
  ] },
  { es: 'Mi cuenta', en: 'My account', links: [
    { href: '/perfil', es: 'Mi perfil', en: 'My profile', icon: 'user' },
    { href: '/mensajes', es: 'Mensajes', en: 'Messages', icon: 'chat' },
    { href: '/perfil?tab=notificaciones', es: 'Notificaciones', en: 'Notifications', icon: 'bell' },
    { href: '/perfil/calendario', es: 'Mi calendario', en: 'My calendar', icon: 'grid' },
    { href: '/perfil/alertas', es: 'Alertas inteligentes', en: 'Smart alerts', icon: 'bell' },
    { href: '/perfil/reclamaciones', es: 'Mis reclamaciones', en: 'My cases', icon: 'chat' },
    { href: '/perfil?tab=ajustes', es: 'Ajustes de cuenta', en: 'Account settings', icon: 'sliders' },
  ] },
];

function Avatar({ user, className = '' }: { user: User | null; className?: string }) {
  const account = mobileAccount(user?.user_metadata, user?.email);
  const [failed, setFailed] = useState<string | null>(null);
  return <span className={'mobile-avatar ' + className} aria-hidden="true">
    {user && account.avatar && failed !== account.avatar
      ? <img src={account.avatar} alt="" referrerPolicy="no-referrer" onError={() => setFailed(account.avatar)} />
      : user && account.initials ? <b>{account.initials}</b> : <Icon name="user" size={23} />}
  </span>;
}

/** Global mobile/app navigation, separate from the desktop nav and the page's back bar. */
export default function MobileHeader() {
  const { locale } = useLocale();
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const client = createClient();
    if (!client) return;
    let active = true, revision = 0;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      revision++;
      if (active) setUser(session?.user ?? null);
    });
    const started = revision;
    void client.auth.getUser().then(({ data }) => {
      if (active && revision === started) setUser(data.user ?? null);
    }).catch(() => {});
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => { if (dialog.current?.open) dialog.current.close(); }, [path]);
  useEffect(() => {
    if (!open) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const media = matchMedia('(min-width:1024px)');
    const resize = () => {
      if (media.matches && !document.documentElement.classList.contains('app-mode')) dialog.current?.close();
    };
    media.addEventListener('change', resize);
    return () => { document.body.style.overflow = old; media.removeEventListener('change', resize); };
  }, [open]);

  const close = () => dialog.current?.close();
  const show = () => {
    if (dialog.current && !dialog.current.open) { dialog.current.showModal(); setOpen(true); }
  };
  const account = mobileAccount(user?.user_metadata, user?.email);
  return (
    <header className="mobile-head">
      <Link href="/" className="mobile-head-logo" aria-label="Pichea">
        <img src="/logo-192.png" width={38} height={38} alt="" />
        <span>PICHEA</span>
      </Link>
      <div className="mobile-head-actions">
        <button ref={trigger} type="button" className="mobile-menu-trigger" onClick={show} aria-label={locale === 'en' ? 'Open menu' : 'Abrir menú'} aria-expanded={open} aria-controls="mobile-navigation">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
        </button>
        <Link href="/perfil" className="mobile-profile-link" aria-label={locale === 'en' ? 'My profile' : 'Mi perfil'}><Avatar user={user}/></Link>
      </div>
      <dialog id="mobile-navigation" ref={dialog} className="mobile-menu-dialog" aria-labelledby="mobile-navigation-title"
        onClose={() => { setOpen(false); trigger.current?.focus(); }} onClick={e => { if (e.target === e.currentTarget) close(); }}>
        <div className="mobile-menu-panel">
          <div className="mobile-menu-top"><h2 id="mobile-navigation-title"><T es="Menú" en="Menu"/></h2><button type="button" onClick={close} className="mobile-menu-close" aria-label={locale === 'en' ? 'Close menu' : 'Cerrar menú'}>×</button></div>
          <Link className="mobile-menu-account" href={user ? '/perfil?tab=ajustes' : '/entrar'} onClick={close}>
            <Avatar user={user}/>
            <span><b>{user ? account.displayName || (locale === 'en' ? 'My account' : 'Mi cuenta') : <T es="Iniciar sesión" en="Sign in"/>}</b><small>{user ? <T es="Ajustes de cuenta" en="Account settings"/> : <T es="Crea tu cuenta en Pichea" en="Create your Pichea account"/>}</small></span>
            <Icon name="chevron" size={18}/>
          </Link>
          <div className="mobile-menu-preferences">
            <div><span><T es="Idioma" en="Language"/></span><LanguageToggle/></div>
            <div><span><T es="Tema" en="Theme"/></span><ThemeToggle className="mobile-menu-theme"/></div>
          </div>
          <nav className="mobile-menu-links" aria-label={locale === 'en' ? 'Main menu' : 'Menú principal'}>
            {groups.map(group => <section key={group.es}><h3><T es={group.es} en={group.en}/></h3>{group.links.map(item => {
              const active = item.href === path;
              return <Link key={item.href} href={item.href} onClick={close} aria-current={active ? 'page' : undefined}><Icon name={item.icon} size={19}/><span><T es={item.es} en={item.en}/></span><Icon name="chevron" size={15}/></Link>;
            })}</section>)}
          </nav>
        </div>
      </dialog>
    </header>
  );
}
