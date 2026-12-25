'use server';
import { monthly, subscribe, stopRenewal } from '@/lib/agenda/membership';
import { redirect } from 'next/navigation';
import { randomUUID, randomBytes } from 'node:crypto';
import { requireSession } from '@/lib/auth';
import { safeEmail, validCardId } from '@/lib/connect-server';
import { siteUrl } from '@/lib/stripe';
import { removeAgendaBrandFiles, uploadAgendaBrand } from '@/lib/agenda/branding';
import { stripe, live, accountReady, verifyMerchant } from '@/lib/agenda/payment';
import { cents } from '@/lib/commerce';
import {
  at,
  local,
  minutes,
  plus,
  check,
  schedule,
  Rule,
  contacts,
  dayPlus,
  type Service,
} from '@/lib/agenda/core';
import {
  context,
  pathFor,
  googleLink,
  checkout,
  reminders,
  release,
  sql,
  withConnection,
  enabled,
} from '@/lib/agenda/server';
import { createHmac } from 'node:crypto';
export async function agendaAction(f: FormData) {
  const val = (k: string, max = 160) =>
    String(f.get(k) || '')
      .trim()
      .slice(0, max);
  const all = (k: string) => f.getAll(k).map(String);
  const number = (k: string, min = 0, max = 1440) => {
    const n = Number(val(k));
    check(Number.isInteger(n) && n >= min && n <= max);
    return n;
  };
  const usd = (k: string) => {
    try {
      return cents(val(k) || '0');
    } catch {
      throw new Rule('Revisa los importes.');
    }
  };
  const shop = val('shop'),
    op = val('op'),
    admin = f.has('admin'),
    url = pathFor(shop, admin),
    s = await requireSession(url);
  const today = local(new Date()).slice(0, 10);
  const day = val('day') || today;
  const back = url + '?day=' + encodeURIComponent(/^\d{4}-\d\d-\d\d$/.test(day) ? day : today);
  const settingsArea = admin ? new Map([
    ['configure','reservas'], ['staff','equipo'], ['service','servicios'],
    ['connectStripe','pagos'], ['newplan','clientes'], ['archiveplan','clientes'],
    ['credit','clientes'], ['import','clientes'], ['google','compartir'], ['branding','marca'],
  ]).get(op) : undefined;
  const returnTo = settingsArea ? back + '&ajuste=' + settingsArea : back;
  let next = '';
  let oldBrandFiles: string[] = [];
  try {
    check(enabled() && shop);
    let started=false;
    next = await withConnection(() => sql().begin(async (t) => {
      started=true;
      const { l, owner, uid, settings, staff, items, email } = await context(t, shop, s, admin);
      const boss = admin && owner,
        person = staff.find((x) => x.id === val('staff'));
      const name = val('name'),
        phone = val('phone', 32),
        mail = val('email', 254).toLowerCase();
      const ok = returnTo + '&ok=1' + (settingsArea ? '#ajustes' : '');
      const selected = (ids: string[]) =>
        ids.map((id) => {
          const item = items.find((x) => x.id === id);
          check(item);
          return item;
        });
      if (op === 'connectStripe') {
        check(boss && l.status === 'approved' && accountReady() && f.has('acceptConnect') && email);
        await t`select pg_advisory_xact_lock(hashtextextended(${uid},38))`;
        const [existing] =
          await t`select account from agenda.merchant where owner_id=${uid} and live=${live()}`;
        let account = existing?.account;
        if (!account) {
          const a = await stripe(
            'accounts',
            {
              type: 'express',
              country: 'US',
              email,
              'capabilities[transfers][requested]': 'true',
              'capabilities[card_payments][requested]': 'true',
              'metadata[owner]': uid,
            },
            'cc-owner-' + uid,
          );
          check(/^acct_[A-Za-z0-9]+$/.test(a.id));
          account = a.id;
          await t`insert into agenda.merchant(owner_id,live,account) values(${uid},${live()},${account})`;
        }
        const target = siteUrl() + url;
        const link = await stripe('account_links', {
          account,
          type: 'account_onboarding',
          refresh_url: target,
          return_url: target,
        });
        check(link.url?.startsWith('https://connect.stripe.com/'));
        return String(link.url);
      } else if (op === 'newplan') {
        check(boss && monthly() && settings?.enabled);
        const item = selected([val('service')])[0],
          amount = usd('amount'),
          units = number('units', 1, 100);
        check(item.active && !item.extra && !item.deposit && amount >= 50);
        await t`insert into agenda.plan(shop,service,amount,units) values(${shop},${item.id},${amount},${units})`;
      } else if (op === 'archiveplan') {
        check(boss && monthly());
        await t`update agenda.plan set active=false where shop=${shop} and id=${val('plan')}`;
      } else if (op === 'joinplan') {
        check(!admin && email && f.has('recurring'), 'Confirma el cobro mensual.');
        return subscribe(t, shop, l.owner_id, uid, email, val('plan'));
      } else if (op === 'leaveplan') {
        check(!admin && f.has('cancelPlan'));
        await stopRenewal(t, shop, uid, val('member'));
      } else if (op === 'google') {
        check(boss && settings.enabled && f.has('approve'));
        await googleLink(shop, l.owner_id);
      } else if (op === 'branding') {
        check(boss, 'Solo el dueño puede cambiar la marca.');
        check(settings?.branding !== undefined, 'La configuración de marca todavía no está activa.');
        const assets = await uploadAgendaBrand(shop, f, settings.branding);
        oldBrandFiles = assets.old;
        await t`update agenda.shop set branding=${t.json(assets.brand)} where id=${shop} and owner=${uid}`;
      } else if (op === 'configure') {
        check(
          boss && (!f.has('enabled') || l.status === 'approved'),
          'Activa primero una ficha aprobada como dueño.',
        );
        const on = f.has('enabled');
        if (!on)
          check(
            !(
              await t`select 1 from agenda.enrollment where shop=${shop} and state not in ('ended','expired') limit 1`
            ).length,
            'Debes atender las membresías vigentes antes de apagar la agenda.',
          );
        if (on) {
          check(l.bookable || f.has('enablePublic'), 'Confirma que quieres aceptar reservas públicas.');
          if (!l.bookable)
            await t`update public.listings set bookable=true where id=${shop} and owner_id=${uid}`;
          check(
            items.some((i) => i.active && !i.extra) && staff.some((p) => p.active),
            'Añade personal y servicios antes de activar.',
          );
          check(
            !(
              await t`select 1 from public.bookings where listing_id=${shop} and date>=${today} and status in ('confirmed','pending') limit 1`
            ).length,
            'Tienes reservas vigentes en la agenda anterior. Conserva esa agenda hasta atenderlas.',
          );
        } else
          check(
            !(
              await t`select 1 from agenda.visit where shop=${shop} and state in ('confirmed','hold') limit 1`
            ).length,
            'Hay citas pendientes.',
          );
        await t`update agenda.shop set enabled=${on},retain=${f.has('retain')},policy=${val('policy', 1000)},cutoff=${number('cutoff', 0, 168)},lead=${number('lead', 0, 10080)},boost=${f.has('boost')},revision=gen_random_uuid() where id=${shop}`;
      } else if (op === 'staff') {
        const opens = minutes(val('opens')),
          closes = minutes(val('closes')),
          days = all('days').map(Number),
          commission = usd('commission');
        check(
          boss &&
            name &&
            safeEmail(mail) &&
            opens < closes &&
            days.length &&
            days.every((n) => Number.isInteger(n) && n >= 0 && n < 7) &&
            commission <= 10000 &&
            /^#[0-9a-f]{6}$/i.test(val('color')),
        );
        const fields = {
          name,
          email: mail,
          opens,
          closes,
          days,
          commission,
          color: val('color'),
          active: f.has('active'),
        };
        if (val('staff')) {
          check(person);
          if (!fields.active || person.email !== mail)
            check(
              !(
                await t`select 1 from agenda.visit where staff=${person.id} and state in ('hold','confirmed') limit 1`
              ).length,
              'Reasigna las citas primero.',
            );
          await t`update agenda.staff set ${t(fields)} where shop=${shop} and id=${person.id}`;
        } else await t`insert into agenda.staff ${t({ ...fields, shop })}`;
      } else if (op === 'service') {
        const price = usd('price'),
          deposit = usd('deposit'),
          duration = number('duration', 5, 720),
          gap = number('gap'),
          offset_min = number('offset_min'),
          ids = all('assigned');
        check(
          boss &&
            name &&
            price >= 50 &&
            deposit <= price &&
            (!deposit || deposit >= 50) &&
            (!gap || (offset_min > 0 && gap + offset_min < duration)) &&
            ids.every((id) => staff.some((p) => p.id === id)),
        );
        if (deposit) {
          const [m] = await t`select account from agenda.merchant where owner_id=${uid} and live=${live()}`;
          check(
            m && (await verifyMerchant(m.account)),
            'Completa Stripe Connect y verifica el webhook antes de exigir depósitos.',
          );
        }
        const fields = {
          name,
          price,
          deposit,
          duration,
          gap,
          offset_min,
          buffer: number('buffer', 0, 240),
          extra: f.has('extra'),
          consent: val('consent', 800),
          question: val('question', 220),
          active: f.has('active'),
          staff: ids,
        };
        if (val('item')) {
          selected([val('item')]);
          if (!fields.active || fields.extra || fields.deposit)
            check(
              !(
                await t`select 1 from agenda.plan p join agenda.enrollment e on p.id=e.plan where p.service=${val('item')} and e.state not in ('ended','expired') limit 1`
              ).length,
              'Hay membresías activas para este servicio.',
            );
          await t`update agenda.service set ${t(fields)} where id=${val('item')} and shop=${shop}`;
        } else await t`insert into agenda.service ${t({ ...fields, shop })}`;
        await t`update agenda.shop set revision=gen_random_uuid() where id=${shop}`;
      } else if (op === 'import') {
        check(boss);
        const file = f.get('csv');
        check(file instanceof File && file.size < 150000);
        const rows = contacts(await file.text());
        check(rows.length);
        await t`insert into agenda.client ${t(rows.map((r) => ({ ...r, shop })))} on conflict(shop,email) do update set name=excluded.name,phone=excluded.phone`;
      } else if (op === 'credit') {
        const kind = val('kind'),
          amount = usd('price'),
          code = randomBytes(12).toString('hex').toUpperCase(),
          gift = kind === 'gift';
        check(
          boss &&
            ['gift', 'package', 'membership'].includes(kind) &&
            amount &&
            val('expires') >= today &&
            (gift || safeEmail(mail)) &&
            f.has('collected'),
        );
        const service = gift ? null : selected([val('item')])[0].id;
        await t`insert into agenda.credit(code,shop,kind,email,service,remaining,expires) values(${code},${shop},${kind},${gift ? '' : mail},${service},${gift ? amount : number('count', 1, 500)},${val('expires')})`;
        await t`insert into agenda.receipt(shop,method,amount,reference) values(${shop},'Venta en caja',${amount},${code.slice(-6)})`;
      } else if (op === 'wait') {
        check(!admin && person?.active && day >= today && day <= dayPlus(today, 365));
        const item = selected([val('main')])[0];
        check(item.active && !item.extra && (!item.staff.length || item.staff.includes(person.id)));
        await t`insert into agenda.waiting(shop,staff,customer,service,day) values(${shop},${person.id},${uid},${item.id},${day}) on conflict do nothing`;
      } else if (op === 'new' || op === 'block') {
        const block = op === 'block',
          times = number('repeat', 1, 12),
          start = at(day, val('time'));
        check(
          person?.active &&
            (!block || admin) &&
            day >= today &&
            day <= dayPlus(today, 365) &&
            (!admin ? settings?.enabled : true),
        );
        check(block || name);
        const list: Service[] = block
          ? [
              {
                id: 'block',
                active: true,
                extra: false,
                staff: [],
                duration: number('length', 5, 720),
                price: 0,
                deposit: 0,
                gap: 0,
                buffer: 0,
                offset_min: 0,
                name: 'Bloqueo',
                consent: '',
                question: '',
              },
            ]
          : selected([val('main'), ...all('extras')]);
        check(
          block || settings?.revision === val('revision'),
          'Los servicios cambiaron. Actualiza y vuelve a intentar.',
        );
        check(block || settings.enabled, 'Activa la agenda primero.');
        const customerMail = admin ? mail : email || '';
        check(
          block || (admin ? !mail || safeEmail(mail) : safeEmail(customerMail)),
          'Verifica el correo de la cuenta.',
        );
        check(!f.has('sms') || /^\+1\d{10}$/.test(phone), 'Incluye el +1 y diez dígitos.');
        const answers = list.map((i) => {
          const answer = val('q' + i.id, 500);
          check(!i.question || answer, 'Completa el formulario.');
          check(!i.consent || f.has('agree' + i.id), 'Falta aceptar el consentimiento.');
          return answer;
        });
        if (!admin) {
          check(f.has('terms'), 'Acepta las condiciones de reserva.');
          const [limit] =
            await t`select count(*)::int n from agenda.visit where shop=${shop} and customer=${uid} and state in ('hold','confirmed') and start_at>now()`;
          check(limit.n + times <= 12, 'Ya tienes varias citas abiertas.');
        }
        const key = process.env.PICHEA_BOOST_SECRET;
        const signed =
          key &&
          createHmac('sha256', key)
            .update(shop + ':' + today)
            .digest('hex');
        const boost = !!(!admin && settings.boost && signed && signed === val('ref'));
        if (customerMail && !block)
          await t`insert into agenda.client(shop,email,name,phone) values(${shop},${customerMail},${name},${phone}) on conflict do nothing`;
        for (let i = 0; i < times; i++) {
          const date = plus(start, i * number('weeks', 1, 8) * 10080),
            plan = schedule(date, person, list),
            id = randomUUID();
          check(
            +date > Date.now() + (admin ? 0 : settings.lead * 60000) &&
              local(date).slice(0, 10) <= dayPlus(today, 365),
            'El horario no está disponible. Verifica la anticipación mínima.',
          );
          const due = admin ? 0 : plan.deposit;
          check(!due || times === 1, 'Las citas con depósito se reservan individualmente.');
          check(
            admin ||
              !(
                await t`select 1 from agenda.visit where shop=${shop} and customer=${uid} and state in ('confirmed','hold') and start_at<${plan.finish} and finish>${date}`
              ).length,
            'Ya tienes una cita en ese horario.',
          );
          const detail = {
            retain: settings.retain,
            items: list,
            answers,
            policy: settings.policy,
            cutoff: settings.cutoff,
            boost,
            actor: uid,
            accepted: new Date().toISOString(),
            manual: admin,
          };
          const [v] =
            await t`insert into agenda.visit(id,shop,staff,customer,name,email,phone,sms,marketing,start_at,finish,busy,state,detail,amount,deposit,commission)
 values(${id},${shop},${person.id},${admin ? null : uid},${block ? 'Bloqueado' : name},${customerMail},${phone},${!admin && f.has('sms')},${!admin && f.has('marketing')},${date},${plan.finish},${plan.busy}::tstzmultirange,${block ? 'block' : due ? 'hold' : 'confirmed'},${t.json(detail)}::jsonb,${plan.amount},${due},${person.commission}) returning *`;
          if (!admin)
            await t`delete from agenda.waiting where shop=${shop} and staff=${person.id} and day=${local(date).slice(0, 10)} and customer=${uid} and service=${list[0].id}`;
          if (due) return checkout(t, v, l.owner_id, due, false);
          if (!block) await reminders(t, id);
        }
      } else if (op === 'unsubscribe') {
        await t`update agenda.visit set sms=false,marketing=false where customer=${uid} and shop=${shop}`;
        await t`delete from agenda.outbox where shop=${shop} and recipient=${uid} and sent is null and (channel='sms' or body like '¿Te gustaría%')`;
      } else {
        check(validCardId(val('visit')));
        const [v] = await t`select * from agenda.visit where shop=${shop} and id=${val('visit')} for update`;
        check(v && (admin ? staff.some((p) => p.id === v.staff) : v.customer === uid), 'Cita no disponible.');
        check(
          !(await t`select 1 from agenda.receipt where visit=${v.id} and status='open'`).length,
          'Pago en curso. Espera la confirmación o expiración de Stripe.',
        );
        check(v.state === 'confirmed' || (v.state === 'block' && admin && op === 'cancel'));
        const balance = v.amount - v.paid;
        if (op === 'refund') {
          check(boss && v.paid > 0 && f.has('approve'));
          const rs = await t`select * from agenda.receipt where visit=${v.id} and status='paid'`;
          check(
            rs.length === 1 && rs[0].intent && rs[0].amount === v.paid,
            'Los pagos mixtos necesitan conciliación manual.',
          );
          const r = rs[0];
          const refund = await stripe(
            'refunds',
            { payment_intent: r.intent, reverse_transfer: 'true' },
            'agenda-refund-' + r.id,
          );
          check(
            refund.status === 'succeeded' && refund.amount === v.paid,
            'Reembolso pendiente. Verifica el estado en Stripe.',
          );
          await t`update agenda.receipt set status='refunded',refund_id=${refund.id} where id=${r.id}`;
          await t`update agenda.visit set state='cancelled',paid=0 where id=${v.id}`;
          await reminders(t, v.id);
          await release(t, v);
        } else if (op === 'cancel' || op === 'move') {
          check(
            admin || +v.start_at > Date.now() + v.detail.cutoff * 3600000,
            'Contacta al negocio para cambios fuera del plazo.',
          );
          if (op === 'cancel') {
            if (v.member_invoice) {
              await t`update agenda.credit set remaining=remaining+1 where code=(select credit from agenda.billing_cycle where invoice=${v.member_invoice})`;
              await t`update agenda.receipt set status='refunded' where visit=${v.id} and method='Crédito'`;
              await t`update agenda.visit set paid=0,member_invoice=null where id=${v.id}`;
            } else check(!v.paid, 'Primero concilia el reembolso del pago con el negocio.');
            await t`update agenda.visit set state='cancelled' where id=${v.id}`;
          } else {
            check(person?.active && (admin || person.id === v.staff));
            const date = at(val('newDay') || day, val('time')),
              plan = schedule(date, person, v.detail.items);
            check(
              +date > Date.now() + (admin ? 0 : settings.lead * 60000) &&
                local(date).slice(0, 10) <= dayPlus(today, 365),
            );
            check(+date !== +v.start_at || v.staff !== person.id, 'Selecciona un horario diferente.');
            if (v.member_invoice)
              check(
                (
                  await t`select 1 from agenda.billing_cycle where invoice=${v.member_invoice} and starts<=${date} and ends>${date}`
                ).length,
                'Selecciona una fecha dentro de la membresía.',
              );
            if (v.customer)
              check(
                !(
                  await t`select 1 from agenda.visit where shop=${shop} and id<>${v.id} and customer=${v.customer} and state in ('confirmed','hold') and start_at<${plan.finish} and finish>${date}`
                ).length,
                'El cliente ya tiene otra cita.',
              );
            await t`update agenda.visit set staff=${person.id},commission=${person.commission},start_at=${date},finish=${plan.finish},busy=${plan.busy}::tstzmultirange where id=${v.id}`;
          }
          await reminders(t, v.id);
          await release(t, v);
        } else if (op === 'redeem') {
          check(
            monthly() &&
              !admin &&
              v.customer === uid &&
              !v.paid &&
              v.detail.items.length === 1 &&
              +v.start_at > Date.now(),
          );
          const [benefit] =
            await t`select b.credit,b.invoice from agenda.billing_cycle b join agenda.enrollment e on e.id=b.enrollment join agenda.credit c on b.credit=c.code where e.id=${val('member')} and e.shop=${shop} and e.customer=${uid} and b.starts<=now() and b.ends>now() and b.starts<=${v.start_at} and b.ends>${v.start_at} and c.service=${v.detail.items[0].id} and c.remaining>0 for update of c`;
          check(benefit, 'La cita debe estar dentro del periodo pagado y tener sesiones disponibles.');
          await t`update agenda.credit set remaining=remaining-1 where code=${benefit.credit}`;
          await t`update agenda.visit set member_invoice=${benefit.invoice},paid=amount where id=${v.id}`;
          await t`insert into agenda.receipt(shop,visit,method,amount,reference) values(${shop},${v.id},'Crédito',${balance},${benefit.invoice})`;
        } else if (op === 'card') {
          check(balance > 0);
          return checkout(t, v, l.owner_id, balance, admin);
        } else if (op === 'pay') {
          check(admin && balance > 0);
          check(Number(val('prior')) === v.paid, 'Balance actualizado. Revisa el saldo.');
          const method = val('method'),
            code = val('code').toUpperCase();
          check(['Efectivo', 'Crédito', 'ATH Móvil', 'Terminal externo'].includes(method));
          let amount = usd('amount');
          if (method === 'Crédito') {
            const [card] =
              await t`select * from agenda.credit where shop=${shop} and code=${code} and not exists(select 1 from agenda.billing_cycle where credit=${code}) and expires>=${today} and remaining>0 for update`;
            check(card, 'Crédito inválido o vencido.');
            const gift = card.kind === 'gift';
            check(
              gift ||
                (v.email === card.email &&
                  v.detail.items.length === 1 &&
                  v.detail.items[0].id === card.service &&
                  v.paid === 0),
              'El paquete debe coincidir con el cliente y el servicio sin pagos previos.',
            );
            amount = gift ? Math.min(card.remaining, balance) : balance;
            await t`update agenda.credit set remaining=remaining-${gift ? amount : 1} where code=${code}`;
          }
          check(amount > 0 && amount <= balance && f.has('collected'));
          await t`insert into agenda.receipt(shop,visit,method,amount,reference) values(${shop},${v.id},${method},${amount},${method === 'Crédito' ? code.slice(-6) : uid})`;
          await t`update agenda.visit set paid=paid+${amount} where id=${v.id}`;
        } else if (op === 'done' || op === 'absent') {
          check(
            admin && +v.start_at <= Date.now() && (op === 'done' ? balance === 0 : v.paid <= v.deposit),
            'Verifica la hora y el balance antes de cerrar.',
          );
          if (op === 'absent' && v.paid)
            check(
              v.detail.retain && f.has('ack'),
              'Sin autorización de retención. Debes tramitar el reembolso.',
            );
          let fee = 0;
          if (op === 'done' && v.detail.boost && v.customer) {
            const [prior] =
              await t`select 1 from agenda.visit where shop=${shop} and (customer=${v.customer} or email=${v.email}) and state='done' limit 1`;
            const [legacy] =
              await t`select 1 from public.bookings where listing_id=${shop} and user_id=${v.customer} and status='confirmed' limit 1`;
            const pct = Number(process.env.PICHEA_BOOST_BPS || 0);
            if (!prior && !legacy && Number.isInteger(pct) && pct > 0 && pct <= 10000)
              fee = Math.round((v.amount * pct) / 10000);
          }
          await t`update agenda.visit set state=${op},referral=${fee} where id=${v.id}`;
          await reminders(t, v.id);
        } else throw new Rule('Acción no disponible.');
      }
      return ok;
    }), () => started);
  } catch (e) {
    if ((e as { digest?: string }).digest?.startsWith('NEXT_')) throw e;
    const msg =
      e instanceof Rule
        ? e.message
        : (e as { code?: string }).code === '23P01'
          ? 'El horario está ocupado. Prueba otro o únete a la lista de espera.'
          : 'No se pudo completar la operación. Revisa los datos y la conexión.';
    redirect(returnTo + '&error=' + encodeURIComponent(msg) + (settingsArea ? '#ajustes' : ''));
  }
  if (oldBrandFiles.length) await removeAgendaBrandFiles(shop, oldBrandFiles).catch(() => undefined);
  redirect(next);
}
