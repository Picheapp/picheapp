import 'server-only';
import { randomBytes, randomUUID } from 'node:crypto';
import { check, local } from './core';
import { accountReady, live, stripe, verifyMerchant } from '@/lib/agenda/payment';
import { siteUrl } from '@/lib/stripe';
import { sql, pathFor, type Tx } from '@/lib/agenda/server';

export const monthly = () => !!accountReady() && (live() || process.env.PICHEA_AGENDA_MONTHLY === 'test');
export async function monthlyView(shop: string, user: string, admin: boolean) {
  if (!monthly()) return { plans: [], memberships: [] };
  const q = sql();
  const plans =
    await q`select p.*,s.name from agenda.plan p join agenda.service s on p.service=s.id where p.shop=${shop} and p.active and s.active and not s.extra and s.deposit=0 order by p.amount`;
  const memberships = admin
    ? []
    : await q`select e.id,e.plan,e.state,p.service,p.amount,p.units,s.name,c.remaining,b.ends from agenda.enrollment e join agenda.plan p on e.plan=p.id join agenda.service s on p.service=s.id left join agenda.billing_cycle b on b.enrollment=e.id and now()>=b.starts and now()<b.ends left join agenda.credit c on c.code=b.credit where e.shop=${shop} and e.customer=${user} and e.state not in ('expired','ended')`;
  return { plans, memberships };
}
export async function subscribe(
  t: Tx,
  shop: string,
  owner: string,
  customer: string,
  email: string,
  plan: string,
) {
  check(monthly() && email, 'Las membresías mensuales requieren Stripe Connect y un correo verificado.');
  const [p] =
    await t`select p.*,s.name from agenda.plan p join agenda.service s on s.id=p.service where p.shop=${shop} and p.id=${plan} and p.active and s.active and not s.extra and s.deposit=0`;
  const [m] = await t`select account from agenda.merchant where owner_id=${owner} and live=${live()}`;
  check(
    p && m && (await verifyMerchant(m.account, true)),
    'Plan o configuración mensual de Stripe no disponible.',
  );
  const [prior] =
    await t`select id from agenda.enrollment where customer=${customer} and plan=${plan} and state not in ('ended','expired')`;
  check(!prior, 'Ya tienes una suscripción o un pago pendiente.');
  const ac = await stripe('accounts/' + m.account);
  check(ac.payouts_enabled && ac.charges_enabled && ac.capabilities?.transfers === 'active');
  const id = randomUUID(),
    back = siteUrl() + pathFor(shop);
  const cs = await stripe(
    'checkout/sessions',
    {
      mode: 'subscription',
      client_reference_id: id,
      customer_email: email,
      'payment_method_types[0]': 'card',
      'metadata[bp_member]': id,
      'subscription_data[metadata][bp_member]': id,
      'subscription_data[transfer_data][destination]': m.account,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': String(p.amount),
      'line_items[0][price_data][recurring][interval]': 'month',
      'line_items[0][price_data][product_data][name]': p.name + ' · ' + p.units + ' sesiones mensuales',
      success_url: back,
      cancel_url: back,
      expires_at: String(Math.floor(Date.now() / 1000) + 1860),
    },
    'bp-plan-' + id,
  );
  check(cs.id && cs.livemode === live() && cs.url?.startsWith('https://checkout.stripe.com/'));
  await t`insert into agenda.enrollment(id,shop,plan,customer,email,merchant,session_id) values(${id},${shop},${plan},${customer},${email},${m.account},${cs.id})`;
  return String(cs.url);
}
export async function stopRenewal(t: Tx, shop: string, customer: string, id: string) {
  check(monthly());
  const [row] =
    await t`select * from agenda.enrollment where shop=${shop} and customer=${customer} and id=${id} for update`;
  check(row, 'No se encontró la membresía.');
  if (row.state === 'pending' && !row.subscription) {
    const result = await stripe('checkout/sessions/' + row.session_id + '/expire', {}, 'bp-expire-' + id);
    check(result.status === 'expired');
    await t`update agenda.enrollment set state='expired' where id=${id}`;
    return;
  }
  check(row.subscription && ['active', 'late', 'pending'].includes(row.state));
  const r = await stripe(
    'subscriptions/' + row.subscription,
    { cancel_at_period_end: 'true' },
    'bp-end-' + id,
  );
  check(r.id === row.subscription && r.cancel_at_period_end && r.livemode === live());
  await t`update agenda.enrollment set state='ending' where id=${id}`;
}
type ProviderObject = {
  id: string;
  livemode?: boolean;
  metadata?: Record<string, string> | null;
  subscription?: string;
  parent?: { subscription_details?: { subscription?: string; metadata?: Record<string, string> } };
  subscription_details?: { metadata?: Record<string, string> };
  client_reference_id?: string | null;
  cancel_at_period_end?: boolean;
};
export async function membershipEvent(type: string, obj: ProviderObject) {
  const id =
    obj.metadata?.bp_member ||
    obj.parent?.subscription_details?.metadata?.bp_member ||
    obj.subscription_details?.metadata?.bp_member;
  if (!id || obj.livemode !== live()) return false;
  if (!monthly()) return true;
  await sql().begin(async (t) => {
    const [r] =
      await t`select e.*,p.amount,p.units,p.service from agenda.enrollment e join agenda.plan p on p.id=e.plan where e.id=${id} for update of e`;
    check(r);
    if (type.startsWith('checkout.')) {
      check(obj.id === r.session_id && obj.client_reference_id === id);
      if (type === 'checkout.session.expired') {
        await t`update agenda.enrollment set state='expired' where id=${id} and state='pending' and subscription is null`;
      } else {
        check(obj.subscription && (!r.subscription || r.subscription === obj.subscription));
        await t`update agenda.enrollment set subscription=${obj.subscription} where id=${id}`;
      }
      return;
    }
    const subId = type.startsWith('invoice.')
      ? obj.parent?.subscription_details?.subscription || obj.subscription
      : obj.id;
    check(subId && /^sub_[a-zA-Z0-9_]+$/.test(subId));
    if (r.subscription) check(r.subscription === subId);
    else {
      const cs = await stripe('checkout/sessions/' + r.session_id);
      check(cs.subscription === subId && cs.client_reference_id === id && cs.livemode === live());
      await t`update agenda.enrollment set subscription=${subId} where id=${id}`;
    }
    if (type === 'customer.subscription.deleted') {
      await t`update agenda.enrollment set state='ended' where id=${id}`;
      return;
    }
    const sub = await stripe('subscriptions/' + subId);
    check(
      sub.id === subId &&
        sub.livemode === live() &&
        sub.metadata?.bp_member === id &&
        sub.transfer_data?.destination === r.merchant,
    );
    if (type === 'invoice.paid') {
      const inv = await stripe('invoices/' + obj.id);
      const line = inv.lines?.data?.[0];
      check(
        inv.id === obj.id &&
          inv.livemode === live() &&
          (inv.parent?.subscription_details?.subscription || inv.subscription) === subId &&
          inv.status === 'paid' &&
          inv.currency === 'usd' &&
          inv.amount_paid === r.amount &&
          inv.total === r.amount &&
          ['subscription_create', 'subscription_cycle'].includes(inv.billing_reason) &&
          inv.lines.data.length === 1 &&
          !inv.lines.has_more &&
          line.amount === r.amount,
      );
      const start = new Date(line.period.start * 1000),
        end = new Date(line.period.end * 1000);
      check(+start < +end);
      const [duplicate] =
        await t`select invoice from agenda.billing_cycle where invoice=${obj.id} or (enrollment=${id} and starts=${start})`;
      if (!duplicate) {
        const code = randomBytes(12).toString('hex').toUpperCase();
        await t`insert into agenda.credit(code,shop,kind,email,service,remaining,expires) values(${code},${r.shop},'membership',${r.email},${r.service},${r.units},${local(new Date(+end - 1)).slice(0, 10)})`;
        await t`insert into agenda.billing_cycle(invoice,enrollment,starts,ends,credit) values(${obj.id},${id},${start},${end},${code})`;
        await t`insert into agenda.receipt(shop,method,amount,reference) values(${r.shop},'Membresía Stripe',${r.amount},${obj.id})`;
      }
    }
    const state =
      sub.status === 'canceled'
        ? 'ended'
        : sub.cancel_at_period_end
          ? 'ending'
          : sub.status === 'active'
            ? 'active'
            : ['unpaid', 'past_due'].includes(sub.status)
              ? 'late'
              : 'pending';
    await t`update agenda.enrollment set state=${state} where id=${id} and state<>'ended'`;
  });
  return true;
}
