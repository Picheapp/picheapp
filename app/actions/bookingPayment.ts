'use server';

import { redirect } from 'next/navigation';
import { requireSession, db } from '@/lib/auth';
import { createCheckout, merchantDestination } from '@/lib/stripe';
import { saleBreakdown } from '@/lib/serviceFee';

export async function payBooking(form: FormData) {
  const code = String(form.get('code') || '').toUpperCase();
  if (!/^R[A-Z0-9]+$/.test(code)) redirect('/perfil?tab=reservas');
  const back = '/reserva/' + code;
  const se = await requireSession(back);
  const client = db();
  if (!client || process.env.STRIPE_BOOKINGS_ENABLED !== 'true') redirect(back);
  const {data:b} = await client.from('bookings').select('id,amount,listing_id')
    .eq('code',code).eq('user_id',se.user.id).eq('status','confirmed').eq('paid',false).eq('checked_in',false).maybeSingle();
  if (!b || !(Number(b.amount) > 0)) redirect(back);
  const {data:l} = await client.from('listings').select('owner_id').eq('id',b.listing_id).maybeSingle();
  const destination = merchantDestination(l?.owner_id);
  if (!destination) redirect(back);
  const amount = Number(b.amount);
  const total = saleBreakdown(amount).total;
  const {data:created,error} = await client.from('payments').insert({
    user_id:se.user.id, kind:'booking', ref:b.id, amount:total, provider:'stripe'
  }).select('id').single();
  let payment = created;
  if (error?.code === '23505') {
    const {data} = await client.from('payments').select('id').eq('kind','booking').eq('ref',b.id)
      .eq('user_id',se.user.id).eq('amount',total).eq('status','pending').maybeSingle();
    payment = data;
  }
  if (!payment) redirect(back + '?error=pago');
  const url = await createCheckout({ name:'Reserva ' + code, amount, paymentId:payment.id, destination, cancelPath:back });
  redirect(url || back + '?error=pago');
}
