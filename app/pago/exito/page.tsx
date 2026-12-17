import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { db } from '@/lib/auth';
import { getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pago — Pichea' };

export default async function PagoExito({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  const user = await getUser();
  const c = user && session_id && /^cs_(test|live)_[A-Za-z0-9]+$/.test(session_id) ? db() : null;
  let ok = false;
  let next = user ? '/perfil?tab=pagos' : '/entrar';
  if (c && user && session_id) {
    const { data: p } = await c.from('payments').select('kind,ref,status')
      .eq('provider', 'stripe').eq('stripe_checkout_id', session_id).eq('user_id', user.id).maybeSingle();
    ok = p?.status === 'paid';
    if (ok && p?.kind === 'ticket') {
      const { data: t } = await c.from('tickets').select('code').eq('id', p.ref).eq('user_id', user.id).maybeSingle();
      if (t) next = `/boleto/${t.code}`;
    } else if (ok && String(p?.kind || '').startsWith('plan:')) next = '/panel?tab=plan';
    else if (ok && p?.kind === 'boost') next = '/vender?tab=anuncios';
  }
  return (
    <>
      <TopBar title="Pago" back="/perfil" />
      <section className="section">
        <div className="panel" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span style={{ fontSize: 48 }}>{ok ? '✅' : '⏳'}</span>
          <h3>{ok ? '¡Pago recibido!' : 'Estamos confirmando tu pago'}</h3>
          <p>{ok ? 'Gracias. Ya aplicamos tu compra.' : 'Si pagaste, se reflejará en unos minutos en tu cuenta.'}</p>
          <Link href={next} className="cta" style={{ height: 48, fontSize: 15, width: '100%' }}>
            Continuar
          </Link>
        </div>
      </section>
    </>
  );
}
