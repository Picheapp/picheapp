import { NextStep } from '@/components/NextStep';
import Link from 'next/link';
import { Suspense } from 'react';
import TopBar from '@/components/TopBar';
import PublishForm from './PublishForm';
import ListingForm from './ListingForm';

import styles from './business-form-mobile.module.css';
import { categories } from '@/lib/data';
import { getRentalType } from '@/lib/rental-types';
import { getUser } from '@/lib/supabase/server';
import { hasSupabase } from '@/lib/supabase/env';

export const metadata = { title: 'Publicar — Pichea' };
export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  datos: 'Falta el nombre o la categoría.',
  foto: 'La foto debe ser una imagen de menos de 4 MB.',
  guardar: 'No pudimos guardar tu negocio. Intenta otra vez.',
};

export default async function Publicar({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string; categoria?: string; sub?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const cats = categories.map((c) => ({ slug: c.slug, label: c.label, section: c.section }));
  const isMarket = sp.tipo === 'market';
  const rental = sp.categoria === 'alquileres' ? getRentalType(sp.sub)?.slug : undefined;
  const back = sp.categoria && cats.some((c) => c.slug === sp.categoria) ? `/publicar?categoria=${sp.categoria}${rental ? `&sub=${rental}` : ''}` : '/publicar';
  const user = hasSupabase && !isMarket ? await getUser() : null;

  return (
    <div className={isMarket ? styles.normalPage : styles.page} data-pichea-light-mobile={isMarket ? undefined : ''}>
      <TopBar title="Publica en Pichea" />
      <section className="section" style={{ paddingBottom: 24 }}>
        {sp.error && ERRORS[sp.error] && (
          <div className="info" style={{ background: '#FDE2E4', color: '#9B1C1C', fontWeight: 600 }}>
            {ERRORS[sp.error]}
          </div>
        )}

        {!isMarket && <NextStep title={user?'Prepara tu ficha':'¿Cómo quieres publicar?'} hint={user?'Ten a mano una foto de portada, horario, dirección y teléfono. Busca tu negocio primero para evitar duplicados.':'Entra para administrar tu ficha o pide ayuda al equipo con el formulario. Si tu negocio ya aparece, abre su ficha y toca «Reclamar este negocio».'}
          actions={user?[['Buscar mi negocio','/buscar']]:[...(hasSupabase ? [['Publicar por mi cuenta',`/entrar?next=${encodeURIComponent(back)}`] as [string,string]]:[]),['Solicitar ayuda','#asistida'],['Buscar mi negocio','/buscar']]} />}
        {user ? (
          <ListingForm categories={cats} initialCategory={sp.categoria} initialRental={rental} userId={user.id} />
        ) : (
          <>
            <div id="asistida" style={{scrollMarginTop:100}}/>
            <Suspense fallback={null}>
              <PublishForm categories={cats} />
            </Suspense>
          </>
        )}
      </section>
    </div>
  );
}
