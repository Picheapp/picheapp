import Link from 'next/link';
import { Suspense } from 'react';
import TopBar from '@/components/TopBar';
import PublishForm from './PublishForm';
import ListingForm from './ListingForm';
import { AreaIcon } from './BusinessFormArea';
import styles from './business-form-mobile.module.css';
import { categories } from '@/lib/data';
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
  searchParams: Promise<{ tipo?: string; categoria?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const cats = categories.map((c) => ({ slug: c.slug, label: c.label, section: c.section }));
  const isMarket = sp.tipo === 'market';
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

        {user ? (
          <ListingForm categories={cats} initialCategory={sp.categoria} userId={user.id} />
        ) : (
          <>
            {hasSupabase && !isMarket && (
              <div className={`panel ${styles.account}`}>
                <h3><AreaIcon area="cuenta" />Crea tu cuenta y publica tú mismo</h3>
                <p>Con una cuenta subes tus fotos, recibes reservas y manejas todo desde tu panel.</p>
                <Link href="/entrar?next=/publicar" className="cta" style={{ height: 48, fontSize: 15 }}>
                  Entrar o crear cuenta
                </Link>
              </div>
            )}
            <Suspense fallback={null}>
              <PublishForm categories={cats} />
            </Suspense>
          </>
        )}
      </section>
    </div>
  );
}
