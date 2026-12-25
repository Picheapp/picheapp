import { CardPromo } from '@/components/NextStep';
import { publicUrl, siteSections } from '@/lib/public-sections';
import { Suspense } from 'react';
import Link from 'next/link';
import TopBar from '@/components/TopBar';
import AuthForm from '../entrar/AuthForm';
import { getSession } from '@/lib/auth';
import { hasSupabase } from '@/lib/supabase/env';

export const metadata = { title: 'Pichea para negocios en Puerto Rico', description: siteSections.find(s => s.path === '/negocios')?.description, alternates: { canonical: publicUrl('/negocios') } };
export const dynamic = 'force-dynamic';

const PERKS = [
  ['🧾', 'Facturas', 'Crea y envía facturas por WhatsApp o email'],
  ['📈', 'Ventas', 'Reservas, pedidos, boletos y facturas en un solo sitio'],
  ['🏷️', 'Cupones', 'Descuentos para traer más clientes'],
  ['🛍️', 'Tienda', 'Vende productos desde tu perfil'],
  ['📅', 'Reservas', 'Citas con tu equipo, salas o equipo'],
  ['🎬', 'Videos, reels e historias', 'Muestra lo que haces todos los días'],
  ['⭐', 'Reseñas', 'Contesta reseñas y lleva clientes a Google'],
  ['📣', 'Anuncios', 'Sal primero en el inicio y en la búsqueda'],
];

/** Entrada para dueños de negocios: después de entrar van directo a su panel. */
export default async function Negocios() {
  const se = await getSession();
  return (
    <>
      <TopBar title="Pichea para negocios" back="/" />
      <section className="biz-hero">
        <span className="biz-kicker">PARA DUEÑOS DE NEGOCIOS</span>
        <h1>Maneja tu negocio desde Pichea</h1>
        <p>Tu página, tus ventas, tus facturas y tus clientes en un solo panel. Gratis para empezar.</p>
        {se && (
          <Link href="/panel" className="cta" style={{ height: 50 }}>
            Ir a mi panel
          </Link>
        )}
      </section>
      <section className="section">
        <CardPromo /><div className="biz-perks">
          {PERKS.map(([i, t, d]) => (
            <div key={t}>
              <span>{i}</span>
              <b>{t}</b>
              <small>{d}</small>
            </div>
          ))}
        </div>
      </section>
      {!se && (
        <section className="section" style={{ paddingBottom: 24 }}>
          <div className="section-title">
            <h2>Entra o crea tu cuenta de negocio</h2>
          </div>
          {hasSupabase && (
            <Suspense fallback={null}>
              <AuthForm next="/panel" />
            </Suspense>
          )}
          <p className="sub">
            ¿Tu negocio ya sale en Pichea? Búscalo y toca «Reclamar». ¿No sale? <Link href="/publicar">Publícalo aquí</Link>.
          </p>
        </section>
      )}
    </>
  );
}
