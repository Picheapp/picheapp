import Link from 'next/link';
import { Suspense } from 'react';
import { LanguageToggle, T } from '@/components/I18n';
import AuthForm from './AuthForm';
import ModeIcon from './ModeIcon';
import { ENTRY_MODES, entryMode, entryDestination, type EntryMode } from '@/lib/login-entry';
import { hasSupabase } from '@/lib/supabase/env';
import './entry.css';

export const metadata = { title: 'Entrar — Pichea' };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ tipo?: string; next?: string; modo?: string }> }) {
  const sp = await searchParams;
  const picked = entryMode(sp.tipo);
  const inferred = typeof sp.next === 'string' && /^\/acceso\/[a-z]+$/.test(sp.next) ? entryMode(sp.next.slice(8)) : null;
  const selected = picked ?? inferred ?? 'usuario';
  const mode = ENTRY_MODES[selected];
  const destination = entryDestination(picked, sp.next);
  const note = {
    usuario: {es:'Guarda tus lugares favoritos y maneja tus reservas.',en:'Save your favorite places and manage your bookings.'},
    negocio: {es:'Entra con la cuenta que administra tu negocio.',en:'Sign in with the account that manages your business.'},
    empleado: {es:'Usa el correo que tu negocio añadió al equipo.',en:'Use the email your business added to its team.'},
    agencia: {es:'Usa tu cuenta para ver los negocios que te dieron acceso.',en:'Use your account to view the businesses that gave you access.'},
  }[selected];
  return (
    <section className="pichea-entry" data-entry-mode={selected} aria-labelledby="pichea-entry-heading">
      <div className="pichea-entry-shell">
        <div className="pichea-entry-brand">
          <img className="pichea-entry-watermark" src="/logo-192.png" alt="" aria-hidden="true" width={300} height={300} />
          <div className="pichea-entry-brandbar">
            <Link href="/" className="pichea-entry-logo" aria-label="Pichea">
              <img src="/logo-192.png" alt="" width={38} height={38} />
              <span>PICHEA</span>
            </Link>
            <LanguageToggle />
          </div>
          <div className="pichea-entry-message">
            <p className="pichea-entry-kicker"><T es="HECHO PARA PUERTO RICO" en="MADE FOR PUERTO RICO"/></p>
            <h2><T es={mode.headline} en={mode.headlineEn}/><br/><em><T es={mode.finish} en={mode.finishEn}/></em></h2>
            <p className="pichea-entry-intro"><T es={mode.description} en={mode.descriptionEn}/></p>
            <ul role="list" className="pichea-entry-topics">
              <li><T es="Restaurantes" en="Restaurants"/></li>
              <li><T es="Eventos" en="Events"/></li>
              <li><T es="Servicios" en="Services"/></li>
            </ul>
          </div>
        </div>
        <div className="pichea-entry-panel">
          <header className="pichea-entry-panel-title">
            <h1 id="pichea-entry-heading"><T es="Entra a Pichea" en="Sign in to Pichea"/></h1>
            <p><T {...note}/></p>
          </header>
          <nav className="pichea-entry-modes" aria-label="Tipo de acceso">
            {(Object.keys(ENTRY_MODES) as EntryMode[]).map(key => <Link key={key} href={'/entrar?tipo='+key+'&next='+encodeURIComponent(entryDestination(key))} aria-current={key===selected?'page':undefined}><ModeIcon mode={key}/><span><T es={ENTRY_MODES[key].es} en={ENTRY_MODES[key].en}/></span></Link>)}
          </nav>
          {hasSupabase ? (
            <Suspense fallback={<p className="pichea-entry-loading" role="status"><T es="Cargando acceso…" en="Loading sign-in…"/></p>}>
              <AuthForm presentation="entry" next={destination} initialSignup={sp.modo === 'registro' && selected === 'usuario'} />
            </Suspense>
          ) : (
            <p role="status"><T es="El inicio de sesión no está disponible ahora mismo." en="Sign-in is currently unavailable."/></p>
          )}
          <Link href="/" className="pichea-entry-guest"><T es="Explorar sin cuenta" en="Explore without an account"/></Link>
          <footer className="pichea-entry-footer"><Link href="/privacidad"><T es="Política de privacidad" en="Privacy policy"/></Link><Link href="/admin/entrar"><T es="Administración" en="Administration"/></Link></footer>
        </div>
      </div>
    </section>
  );
}
