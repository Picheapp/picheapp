import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import AuthForm from '@/app/entrar/AuthForm';
import { getSession } from '@/lib/auth';
import { hasSupabase } from '@/lib/supabase/env';
import { signOutAdmin } from '@/app/actions';
import { safeNext } from '@/lib/social-login';

export const metadata = { title: 'Entrar al admin — Pichea' };
export const dynamic = 'force-dynamic';

/** Entrada del panel de administración. Solo entran las cuentas con rol de administrador. */
export default async function AdminEntrar({ searchParams }: { searchParams: Promise<{ next?: string; noadmin?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next || '/admin');
  const se = await getSession().catch(() => null);
  if (se?.isAdmin && !se.profile.banned) redirect(next);

  return (
    <div className="adm-login">
      <div className="adm-card">
        <div className="adm-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-192.png" alt="" width={52} height={52} />
          <div>
            <b>PICHEA</b>
            <span>Panel de administración</span>
          </div>
        </div>

        {se ? (
          <div className="adm-warn">
            <h2>Esta cuenta no es de administrador</h2>
            <p>
              Entraste como <b>{se.user.email}</b>. Para usar el admin, entra con una cuenta de administrador, o pide que le den
              el rol de administrador a esta cuenta.
            </p>
            <form action={signOutAdmin}>
              <button className="cta" type="submit">Salir y entrar con otra cuenta</button>
            </form>
            <Link href="/" className="adm-back">Volver a Pichea</Link>
          </div>
        ) : hasSupabase ? (
          <>
            <h2 className="adm-title">Entrar al admin</h2>
            <p className="adm-sub">Usa tu cuenta de administrador de Pichea.</p>
            <Suspense fallback={null}>
              <AuthForm adminMode next={next} />
            </Suspense>
            <Link href="/" className="adm-back">Volver a Pichea</Link>
          </>
        ) : (
          <p>La base de datos no está conectada en esta versión.</p>
        )}
      </div>
    </div>
  );
}
