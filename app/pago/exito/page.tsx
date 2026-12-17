import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { db } from '@/lib/auth';
import { getCheckout } from '@/lib/stripe';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pago — Pichea' };

export default async function PagoExito({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  const session = session_id ? await getCheckout(session_id) : null;
  const paidAtStripe = Boolean(session?.status === 'complete' && session.payment_status === 'paid' && session.client_reference_id);
  let confirmed = false;
  let next = '/perfil?tab=pagos';

  // La compra se confirma aquí solo después de que el webhook haya aplicado el pago.
  // La página de retorno informa el estado; no ejecuta fulfillment.
  if (paidAtStripe && session?.client_reference_id) {
    const c = db();
    const { data: payment } = c
      ? await c.from('payments').select('kind,ref,status,provider_ref').eq('id', session.client_reference_id).maybeSingle()
      : { data: null };
    confirmed = payment?.status === 'paid' && payment.provider_ref === session.id;
    if (confirmed && payment) {
      if (payment.kind === 'booking' && c) {
        const {data:b} = await c.from('bookings').select('code').eq('id',payment.ref).maybeSingle();
        if (b?.code) next = '/reserva/' + b.code;
      } else if (payment.kind === 'ticket' && c) {
        const { data: ticket } = await c.from('tickets').select('code').eq('id', payment.ref).maybeSingle();
        if (ticket) next = '/boleto/' + ticket.code;
      } else if (String(payment.kind || '').startsWith('plan:')) next = '/panel?tab=plan';
      else if (payment.kind === 'boost') next = '/vender?tab=anuncios';
      else if (payment.kind === 'ad') next = '/panel/anuncios';
      else if (payment.kind === 'order' && c) {
        const { data: order } = await c.from('orders').select('code').eq('id', payment.ref).maybeSingle();
        if (order) next = '/pedido/' + order.code;
      }
    }
  }

  const title = confirmed ? '¡Pago confirmado!' : paidAtStripe ? 'Confirmando tu compra' : session ? 'Pago no completado' : 'No pudimos verificar el pago';
  const message = confirmed
    ? 'La compra ya está aplicada a tu cuenta.'
    : paidAtStripe
      ? 'Stripe recibió el pago. Pichea está esperando la confirmación segura del sistema; actualiza el estado en unos segundos.'
      : session
        ? 'No vemos un pago completado para esta sesión. Revisa tu método de pago o vuelve a intentarlo.'
        : 'No encontramos una sesión de pago válida. Revisa el historial de pagos de tu cuenta.';

  return (
    <>
      <TopBar title="Pago" back="/perfil?tab=pagos" />
      <section className="section" style={{ maxWidth: 620 }}>
        <div className={'payment-result' + (confirmed ? ' is-paid' : paidAtStripe ? ' is-waiting' : ' is-unpaid')} role="status" aria-live="polite">
          <span className="payment-result-mark" aria-hidden="true">{confirmed ? '✓' : paidAtStripe ? '…' : '!'}</span>
          <span className="payment-result-label">{confirmed ? 'PAGO VERIFICADO' : paidAtStripe ? 'CONFIRMACIÓN PENDIENTE' : 'ESTADO DEL PAGO'}</span>
          <h1>{title}</h1>
          <p>{message}</p>
          {confirmed ? (
            <Link href={next} className="cta payment-result-primary">Continuar</Link>
          ) : (
            <div className="payment-result-actions">
              {session_id && <Link href={'/pago/exito?session_id=' + encodeURIComponent(session_id)} className="cta payment-result-primary">Actualizar estado</Link>}
              <Link href="/perfil?tab=pagos" className="btn-s ghost">Ver mis pagos</Link>
            </div>
          )}
          <small>El estado se confirma con Stripe y el registro seguro de Pichea.</small>
        </div>
      </section>
    </>
  );
}
