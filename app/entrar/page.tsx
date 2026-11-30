import { Suspense } from 'react';
import TopBar from '@/components/TopBar';
import AuthForm from './AuthForm';
import { hasSupabase } from '@/lib/supabase/env';

export const metadata = { title: 'Entrar — Pichea' };

export default function Entrar() {
  return (
    <>
      <TopBar title="Entrar a Pichea" back="/perfil" />
      <section className="section" style={{ paddingBottom: 24 }}>
        {hasSupabase ? (
          <Suspense fallback={null}>
            <AuthForm />
          </Suspense>
        ) : (
          <div className="panel">
            <h3>Cuentas en camino</h3>
            <p>Estamos conectando la base de datos. Muy pronto podrás crear tu cuenta aquí.</p>
          </div>
        )}
      </section>
    </>
  );
}
