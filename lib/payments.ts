import { addPoints, db, notify } from '@/lib/auth';

async function ensureRole(userId: string, role: string) {
  const c = db();
  if (!c) return;
  const { data } = await c.from('profiles').select('role').eq('id', userId).maybeSingle();
  if (data && data.role === 'user') await c.from('profiles').update({ role }).eq('id', userId);
}

/** Confirmación de pagos manuales por un administrador. Stripe se liquida exclusivamente via webhook. */
export async function applyPayment(paymentId: string) {
  const c = db();
  if (!c) return;
  const { data: p } = await c.from('payments').select('*').eq('id', paymentId).maybeSingle();
  if (!p || p.provider !== 'manual' || p.status !== 'pending') return false;
  const { data: updated, error } = await c.from('payments').update({ status: 'paid' })
    .eq('id', paymentId).eq('provider', 'manual').eq('status', 'pending').select('id').maybeSingle();
  if (error || !updated) return false;
  const kind = String(p.kind);
  if (kind.startsWith('plan:')) {
    const until = new Date(Date.now() + 30 * 864e5).toISOString();
    await c.from('listings').update({ plan: kind.slice(5), plan_until: until, featured: true }).eq('id', p.ref);
    await ensureRole(p.user_id, 'business');
  }
  if (kind === 'ticket') await c.from('tickets').update({ status: 'paid' }).eq('id', p.ref);
  if (kind === 'boost') await c.from('classifieds').update({ boosted: true }).eq('id', p.ref);
  if (kind === 'ad') await activateAd(p.ref);
  if (kind === 'order') await c.from('orders').update({ paid: true }).eq('id', p.ref);
  if (p.user_id) {
    await addPoints(p.user_id, Math.round(Number(p.amount)));
    await notify(p.user_id, `Pago recibido: $${p.amount}`, '/perfil?tab=pagos');
  }
  return true;
}


/** Activa solo campañas manuales pendientes. Las de Stripe se liquidan por webhook. */
export async function activateAd(id: string) {
  const c = db();
  if (!c) return false;
  const { data: ad, error: readError } = await c.from('ad_campaigns').select('days,owner_id,headline')
    .eq('id', id).eq('status', 'pending').eq('stripe_checkout_required', false).maybeSingle();
  if (readError || !ad) return false;
  const start = new Date().toISOString().slice(0, 10);
  const end = new Date(Date.now() + Number(ad.days) * 864e5).toISOString().slice(0, 10);
  const { data, error } = await c.from('ad_campaigns').update({ status: 'active', starts: start, ends: end })
    .eq('id', id).eq('status', 'pending').eq('stripe_checkout_required', false).select('id').maybeSingle();
  if (error || !data) return false;
  await notify(ad.owner_id as string, `Tu anuncio "${ad.headline}" está activo hasta ${end}`, '/panel/anuncios');
  return true;
}
