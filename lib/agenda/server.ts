import 'server-only';
import postgres from 'postgres';
import { notFound } from 'next/navigation';
import { requireSession, type Session } from '@/lib/auth';
import { check, local, plus, type Service, type Staff } from './core';
import { live, stripe, accountReady } from '@/lib/agenda/payment';
import { siteUrl } from '@/lib/stripe';
import { randomUUID } from 'node:crypto';
export type Tx = postgres.TransactionSql;
export const enabled = () =>
  process.env.PICHEA_AGENDA === '1' ||
  (process.env.VERCEL_ENV === 'production' && process.env.PICHEA_AGENDA !== '0');
let client: postgres.Sql | undefined;
export function sql() {
  const url = process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL_NON_POOLING;
  if (!url) throw Error('Falta conexión a la agenda');
  return (client ??= postgres(url, {
    prepare: false,
    max: 3,
    idle_timeout: 15,
    connect_timeout: 8,
    ssl: 'require',
  }));
}
// Retry only a pooler authentication timeout before application code has run.
export async function withConnection<T>(run:()=>Promise<T>, started:()=>boolean=()=>false):Promise<T>{
  try { return await run(); } catch (error) {
    if (started() || !/EAUTHQUERY|auth_query secret check timed out/.test(String(error))) throw error;
    await new Promise(resolve=>setTimeout(resolve,350));
    return run();
  }
}
export const pathFor = (id: string, admin = false) =>
  (admin ? '/panel/agenda/' : '/citas/') + encodeURIComponent(id);
export async function available(id: string) {
  if (!enabled()) return false;
  const [a] =
    await withConnection(async () => sql()`select 1 from agenda.shop s join public.listings l on s.id=l.id and s.owner=l.owner_id where s.id=${id} and s.enabled and l.bookable and l.status='approved'`);
  return !!a;
}
export async function boostResult(ids: string[]) {
  if (!enabled() || !ids.length) return;
  const [r] =
    await sql()`select s.id,l.name from agenda.shop s join public.listings l on s.id=l.id and s.owner=l.owner_id where s.id in ${sql()(ids.slice(0, 100))} and s.enabled and s.boost and l.status='approved' order by md5(s.id||current_date::text) limit 1`;
  return r;
}
export async function context(t: Tx, id: string, s: Session, admin: boolean, write = true) {
  if (!enabled()) notFound();
  if (write) await t`select pg_advisory_xact_lock(hashtextextended(${id},37))`;
  const [l] =
    await t`select id,owner_id,name,status,bookable,booking_mode from public.listings where id=${id} and owner_id is not null for share`;
  if (!l || s.profile.banned) notFound();
  const owner = s.user.id === l.owner_id;
  const email = s.user.email_confirmed_at ? s.user.email?.toLowerCase() : null;
  if (admin && !owner) {
    if (
      !email ||
      !(
        await t`select 1 from public.listing_team where listing_id=${id} and lower(email)=${email} and (user_id is null or user_id=${s.user.id})`
      ).length
    )
      notFound();
  }
  if (owner && admin && write)
    await t`insert into agenda.shop(id,owner) values(${id},${l.owner_id}) on conflict do nothing`;
  const [settings] = await t`select * from agenda.shop where id=${id}`;
  if (
    (settings && settings.owner !== l.owner_id) ||
    (!admin && (!settings?.enabled || !l.bookable || l.status !== 'approved'))
  )
    notFound();
  const people = await t<Staff[]>`select * from agenda.staff where shop=${id} order by name`;
  const staff = admin && !owner ? people.filter((p) => p.active && p.email === email) : people;
  if (admin && !owner && !staff.length) notFound();
  const items = await t<Service[]>`select * from agenda.service where shop=${id} order by extra,name`;
  return { l, settings, staff, items, owner, uid: s.user.id, email };
}
export async function view(id: string, day: string, admin: boolean) {
  if (!enabled()) notFound();
  const s = await requireSession(pathFor(id, admin));
  return withConnection(() => sql().begin(async (t) => {
    const ctx = await context(t, id, s, admin, false);
    const ids = ctx.staff.map((p) => p.id);
    const visits =
      admin && ids.length
        ? await t`select * from agenda.visit where shop=${id} and staff in ${t(ids)} and (start_at at time zone 'America/Puerto_Rico')::date=${day}::date and state not in ('expired','cancelled') order by start_at`
        : await t`select * from agenda.visit where shop=${id} and customer=${ctx.uid} and state in ('confirmed','hold') order by start_at limit 80`;
    const stats =
      admin && ctx.owner
        ? await t`select p.name,count(*) filter(where v.state='done') as done,count(*) filter(where v.state='absent') as absent,coalesce(sum(v.paid),0)::int as paid,coalesce(sum(round(v.amount*v.commission::numeric/10000)) filter(where v.state='done'),0)::int as earnings,coalesce(sum(v.referral),0)::int as fees from agenda.visit v join agenda.staff p on p.id=v.staff where v.shop=${id} and (start_at at time zone 'America/Puerto_Rico')::date=${day}::date group by p.id,p.name`
        : [];
    const receipts =
      admin && ctx.owner
        ? await t`select method,sum(amount)::int total from agenda.receipt where shop=${id} and status='paid' and (created at time zone 'America/Puerto_Rico')::date=${day}::date group by method`
        : [];
    const clients =
      admin && ctx.owner ? await t`select * from agenda.client where shop=${id} order by name limit 500` : [];
    const credits =
      admin && ctx.owner
        ? await t`select * from agenda.credit where shop=${id} and not exists(select 1 from agenda.billing_cycle where credit=code) and remaining>0 and expires>=(now() at time zone 'America/Puerto_Rico')::date order by expires limit 200`
        : [];
    const occupied = ids.length
      ? await t<
          { staff: string; a: Date; b: Date }[]
        >`select v.staff,lower(r) as a,upper(r) as b from agenda.visit v cross join lateral unnest(v.busy) r where v.shop=${id} and v.staff in ${t(ids)} and (v.start_at at time zone 'America/Puerto_Rico')::date=${day}::date and v.state in ('hold','confirmed','block')`
      : [];
    const [merchant] =
      await t`select account from agenda.merchant where owner_id=${ctx.l.owner_id} and live=${live()}`;
    return {
      ...ctx,
      merchant: merchant?.account as string | undefined,
      visits,
      stats,
      receipts,
      clients,
      credits,
      occupied,
    };
  }));
}
export async function reminders(t: Tx, id: string) {
  const [v] = await t`select * from agenda.visit where id=${id}`;
  await t`delete from agenda.outbox where visit=${id} and sent is null`;
  if (!v.customer) return;
  const jobs: [number, string][] = [];
  if (v.state === 'confirmed') {
    jobs.push([0, 'Cita confirmada para ' + local(v.start_at).replace('T', ' ') + ' (PR).']);
    for (const h of [24, 2])
      if (+v.start_at - Date.now() > h * 3600000)
        jobs.push([h, 'Tu cita es a las ' + local(v.start_at).replace('T', ' ') + ' (PR).']);
  } else if (v.state === 'done') {
    jobs.push([0, '¿Cómo fue tu visita? Déjanos una reseña.']);
    if (v.marketing) for (const d of [30, 60, 90]) jobs.push([-d, '¿Te gustaría reservar otra visita?']);
  } else if (v.state === 'cancelled') jobs.push([0, 'Tu cita fue cancelada.']);
  for (const [h, body] of jobs) {
    const when = h > 0 ? plus(v.start_at, -60 * h) : plus(new Date(), -1440 * h);
    for (const channel of [
      'app',
      ...(v.sms && v.phone && process.env.TWILIO_FROM ? ['sms'] : []),
      ...(v.email && process.env.RESEND_API_KEY && process.env.AGENDA_FROM ? ['email'] : []),
    ]) {
      if (h < 0 && channel === 'sms') continue;
      const dest = channel === 'sms' ? v.phone : v.email;
      await t`insert into agenda.outbox(shop,visit,recipient,channel,destination,body,at_time,dedup) values(${v.shop},${id},${v.customer},${channel},${dest},${body},${when},${[id, v.state, +v.start_at, channel, h].join(':')}) on conflict do nothing`;
    }
  }
}
export async function release(t: Tx, v: postgres.Row) {
  if (v.state === 'block' || +v.start_at <= Date.now()) return;
  await t`with freed as (delete from agenda.waiting where shop=${v.shop} and staff=${v.staff} and day=${local(v.start_at).slice(0, 10)} and customer is distinct from ${v.customer} and service in (select (x->>'id')::uuid from jsonb_array_elements(${t.json(v.detail.items)}::jsonb) x) returning *) insert into agenda.outbox(shop,recipient,channel,destination,body,at_time,dedup) select shop,customer,'app','','Se liberó un horario en tu lista de espera. Revisa la disponibilidad.',now(),id::text from freed on conflict do nothing`;
}
export async function checkout(t: Tx, v: postgres.Row, owner: string, amount: number, admin: boolean) {
  check(accountReady() && amount >= 50, 'El cobro en línea no está disponible.');
  const [merchant] = await t`select account from agenda.merchant where owner_id=${owner} and live=${live()}`;
  check(merchant, 'El negocio debe completar Stripe Connect.');
  const ac = await stripe('accounts/' + merchant.account);
  check(
    ac.charges_enabled && ac.payouts_enabled && ac.capabilities?.transfers === 'active',
    'Verificación bancaria pendiente.',
  );
  const pay = randomUUID(),
    back = siteUrl() + pathFor(v.shop, admin);
  const cs = await stripe(
    'checkout/sessions',
    {
      mode: 'payment',
      'payment_method_types[0]': 'card',
      client_reference_id: v.id,
      'metadata[agenda_receipt]': pay,
      'metadata[merchant]': merchant.account,
      'payment_intent_data[transfer_data][destination]': merchant.account,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': String(amount),
      'line_items[0][price_data][product_data][name]': 'Cita · ' + v.id.slice(0, 8),
      expires_at: String(Math.floor(Date.now() / 1000) + 1860),
      success_url: back,
      cancel_url: back,
    },
    'agenda-' + pay,
  );
  check(cs.livemode === live() && cs.id && cs.url?.startsWith('https://checkout.stripe.com/'));
  await t`insert into agenda.receipt(id,shop,visit,method,amount,reference,session_id,status) values(${pay},${v.shop},${v.id},'Stripe',${amount},${merchant.account},${cs.id},'open')`;
  return String(cs.url);
}
export async function settleAgenda(
  event: string,
  cs: {
    id: string;
    client_reference_id: string | null;
    livemode?: boolean;
    metadata?: Record<string, string> | null;
    currency: string | null;
    amount_total: number | null;
    payment_status: string;
    payment_intent?: string;
  },
) {
  await sql().begin(async (t) => {
    const [r] =
      await t`select * from agenda.receipt where id=${cs.metadata?.agenda_receipt || null} and session_id=${cs.id}`;
    check(
      r &&
        r.visit === cs.client_reference_id &&
        cs.currency === 'usd' &&
        cs.livemode === live() &&
        cs.amount_total === r.amount &&
        r.reference === cs.metadata?.merchant,
    );
    await t`select pg_advisory_xact_lock(hashtextextended(${r.shop},37))`;
    const [v] = await t`select * from agenda.visit where id=${r.visit} for update`;
    const expired = event === 'checkout.session.expired';
    if (expired) check(cs.payment_status !== 'paid');
    else check(cs.payment_status === 'paid' && cs.payment_intent);
    const updated =
      await t`update agenda.receipt set intent=${cs.payment_intent || null},status=${expired ? 'expired' : 'paid'} where id=${r.id} and status='open' returning id`;
    if (!updated.length) return;
    if (expired) {
      if (v.state === 'hold') {
        await t`update agenda.visit set state='expired' where id=${v.id}`;
        await release(t, v);
      }
    } else {
      check(['hold', 'confirmed'].includes(v.state));
      await t`update agenda.visit set paid=paid+${r.amount},state='confirmed' where id=${v.id}`;
      if (v.state === 'hold') await reminders(t, v.id);
    }
  });
}

export async function googleLink(shop: string, owner: string) {
  const entry = JSON.parse(process.env.AGENDA_GOOGLE_LOCATIONS || '{}')[shop];
  const env = process.env;
  check(
    entry?.owner === owner &&
      /^locations\/[0-9]+$/.test(entry?.location) &&
      env.AGENDA_GOOGLE_CLIENT &&
      env.AGENDA_GOOGLE_SECRET &&
      env.AGENDA_GOOGLE_REFRESH,
    'Falta autorizar la ficha en Google Business Profile.',
  );
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: env.AGENDA_GOOGLE_CLIENT,
      client_secret: env.AGENDA_GOOGLE_SECRET,
      refresh_token: env.AGENDA_GOOGLE_REFRESH,
      grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(6000),
  });
  const token = (await response.json()).access_token;
  check(response.ok && token, 'Google requiere renovar la autorización.');
  const url = 'https://mybusinessplaceactions.googleapis.com/v1/' + entry.location + '/placeActionLinks';
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  const uri = siteUrl() + pathFor(shop);
  const current = await fetch(url, { headers, cache: 'no-store', signal: AbortSignal.timeout(6000) });
  check(current.ok, 'No se pudo verificar la ficha de Google.');
  const data = await current.json();
  if (data.placeActionLinks?.some((link: { uri: string }) => link.uri === uri)) return;
  check(!data.nextPageToken, 'Revisa los enlaces existentes de la ficha de Google.');
  const result = await fetch(url, {
    headers,
    method: 'POST',
    body: JSON.stringify({ uri, placeActionType: 'APPOINTMENT' }),
    signal: AbortSignal.timeout(6000),
  });
  check(result.ok, 'Google no aceptó el enlace de reservas.');
}
