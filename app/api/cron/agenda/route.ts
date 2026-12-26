import { enabled, sql, settleAgenda, pathFor } from '@/lib/agenda/server';
import { notify } from '@/lib/auth';
import { stripe, accountReady } from '@/lib/agenda/payment';
import { siteUrl } from '@/lib/stripe';

// Trabajo largo: no depende del límite corto del resto del sitio.
export const maxDuration = 300;
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== 'Bearer ' + process.env.CRON_SECRET)
    return new Response(null, { status: 401 });
  if (!enabled()) return new Response(null, { status: 204 });
  const q = sql();
  let sent = 0,
    failed = 0;
  if (accountReady()) {
    const receipts =
      await q`select session_id from agenda.receipt where status='open' and created<now()-interval '32 minutes' order by created limit 10`;
    for (const r of receipts)
      try {
        const cs = await stripe('checkout/sessions/' + r.session_id);
        if (cs.status === 'expired' || cs.payment_status === 'paid')
          await settleAgenda(
            cs.status === 'expired' ? 'checkout.session.expired' : 'checkout.session.completed',
            cs,
          );
      } catch {
        failed++;
      }
  }
  const jobs =
    await q`with due as (select o.id from agenda.outbox o join agenda.shop s on s.id=o.shop join public.listings l on l.id=s.id and s.owner=l.owner_id where s.enabled and l.status='approved' and o.sent is null and o.at_time<=now() and (o.lease is null or o.lease<now()) and o.attempts<5 order by o.at_time limit 24 for update of o skip locked)
 update agenda.outbox o set attempts=attempts+1,lease=now()+interval '5 minutes' from due where o.id=due.id returning o.*`;
  await Promise.all(
    jobs.map(async (j) => {
      try {
        const [active] =
          await q`select o.id from agenda.outbox o left join agenda.visit v on v.id=o.visit where o.id=${j.id} and o.sent is null and (o.channel!='sms' or v.sms) and (o.visit is null or (v.state='confirmed' and v.start_at>now()) or (v.state in ('cancelled','done') and o.body not like '¿Te gustaría%') or (v.state='done' and v.marketing and not exists(select 1 from agenda.visit n where n.shop=v.shop and n.customer=v.customer and n.start_at>v.start_at and n.state in ('confirmed','done','hold'))))`;
        if (active) {
          const href = j.body.startsWith('¿Cómo')
            ? '/negocio/' + encodeURIComponent(j.shop) + '#resenas'
            : pathFor(j.shop);
          const text = j.body + ' ' + siteUrl() + href;
          const env = process.env;
          if (j.channel === 'app') await notify(j.recipient, j.body, href);
          else if (j.channel === 'sms') {
            if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM) throw Error();
            const r = await fetch(
              'https://api.twilio.com/2010-04-01/Accounts/' + env.TWILIO_ACCOUNT_SID + '/Messages.json',
              {
                method: 'POST',
                signal: AbortSignal.timeout(7000),
                headers: {
                  Authorization:
                    'Basic ' +
                    Buffer.from(env.TWILIO_ACCOUNT_SID + ':' + env.TWILIO_AUTH_TOKEN).toString('base64'),
                },
                body: new URLSearchParams({
                  From: env.TWILIO_FROM,
                  To: j.destination,
                  Body: 'Pichea · ' + text,
                }),
              },
            );
            if (!r.ok) throw Error();
          } else {
            if (!env.RESEND_API_KEY || !env.AGENDA_FROM) throw Error();
            const r = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              signal: AbortSignal.timeout(7000),
              headers: {
                Authorization: 'Bearer ' + env.RESEND_API_KEY,
                'Content-Type': 'application/json',
                'Idempotency-Key': 'bp-' + j.id,
              },
              body: JSON.stringify({
                from: env.AGENDA_FROM,
                to: [j.destination],
                subject: 'Pichea · Tu cita',
                text,
              }),
            });
            if (!r.ok) throw Error();
          }
          sent++;
        }
        await q`update agenda.outbox set sent=now() where id=${j.id}`;
      } catch {
        failed++;
      }
    }),
  );
  return Response.json({ sent, failed });
}
export async function POST(req: Request) {
  return GET(req);
}
