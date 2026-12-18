import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { db } from '@/lib/auth';
import { getCheckout } from '@/lib/stripe';
import { applyStripeCheckout } from '@/lib/payments';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pago — Pichea' };

export default async function PagoExito({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  const s = session_id ? await getCheckout(session_id) : null;
  let ok = false;
  let next = '/perfil?tab=pagos';
  if (s && s.payment_status === 'paid' && s.client_reference_id) {
    try {
      ok = await applyStripeCheckout(s);
    } catch (error) {
      console.error('[payments] success page could not apply payment:', error instanceof Error ? error.message : String(error));
    }
    if (ok) {
      const c = db();
      const { data: p } = c ? await c.from('payments').select('kind,ref').eq('id', s.client_reference_id).maybeSingle() : { data: null };
      if (p?.kind === 'ticket' && c) {
        const { data: t } = await c.from('tickets').select('code').eq('id', p.ref).maybeSingle();
        if (t) next = `/boleto/${t.code}`;
      } else if (String(p?.kind || '').startsWith('plan:')) next = '/panel?tab=plan';
      else if (p?.kind === 'boost') next = '/vender?tab=anuncios';
      else if (p?.kind === 'ad') next = '/panel/anuncios';
      else if (p?.kind === 'booking' && c) {
        await c.from('bookings').update({ paid: true }).eq('id', p.ref);
        next = '/perfil?tab=reservas&reserva=ok';
      }
      else if (p?.kind === 'deal' && c) {
        const { data: v } = await c.from('deal_vouchers').select('code').eq('id', p.ref).maybeSingle();
        if (v) next = `/mi-oferta/${v.code}`;
      } else if (p?.kind === 'order' && c) {
        const { data: o } = await c.from('orders').select('code').eq('id', p.ref).maybeSingle();
        if (o) next = `/pedido/${o.code}`;
      }
    }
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

