import Link from 'next/link';
import { Suspense } from 'react';
import { LanguageToggle, T } from '@/components/I18n';
import AuthForm from './AuthForm';
import { hasSupabase } from '@/lib/supabase/env';
import './entry.css';

export const metadata = { title: 'Entrar — Pichea' };

export default function Entrar() {
  return (
    <section className="pichea-entry" aria-labelledby="pichea-entry-heading">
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
            <h2><T es="Todo Puerto Rico," en="All of Puerto Rico,"/><br/><em><T es="más cerca." en="closer."/></em></h2>
            <p className="pichea-entry-intro"><T es="Descubre dónde comer, qué hacer y a quién llamar en todo Puerto Rico." en="Find where to eat, what to do and who to call across Puerto Rico."/></p>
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
            <p><T es="Guarda tus lugares favoritos y maneja tus reservas." en="Save your favorite places and manage your bookings."/></p>
          </header>
          {hasSupabase ? (
            <Suspense fallback={<p className="pichea-entry-loading" role="status"><T es="Cargando acceso…" en="Loading sign-in…"/></p>}>
              <AuthForm presentation="entry" />
            </Suspense>
          ) : (
            <p role="status"><T es="El inicio de sesión no está disponible ahora mismo." en="Sign-in is currently unavailable."/></p>
          )}
          <Link href="/" className="pichea-entry-guest"><T es="Explorar sin cuenta" en="Explore without an account"/></Link>
          <footer className="pichea-entry-footer"><Link href="/privacidad"><T es="Política de privacidad" en="Privacy policy"/></Link></footer>
        </div>
      </div>
    </section>
  );
}
