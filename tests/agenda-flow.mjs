// Run only on a fresh disposable local PostgreSQL instance. No API calls or actual credentials.
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import postgres from 'postgres';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const port = Number(process.env.AGENDA_TEST_PORT);
assert.ok(Number.isInteger(port) && port > 1024);
const db = postgres({
  host: '127.0.0.1',
  port,
  database: 'postgres',
  username: process.env.USER,
  max: 4,
  onnotice: () => {},
});
const [empty] =
  await db`select to_regclass('public.listings') as table_name,to_regnamespace('agenda') as schema_name`;
assert.equal(empty.table_name, null);
assert.equal(empty.schema_name, null);
const owner = randomUUID(),
  client = randomUUID(),
  emp = randomUUID();
let user = owner,
  session;
const mocks = {
  'server-only': {},
  postgres: () => db,
  'next/navigation': {
    notFound: () => {
      throw Error('access denied');
    },
    redirect: (url) => {
      throw Error(url);
    },
  },
  '@/lib/stripe': { siteUrl: () => 'https://example.invalid' },
  '@/lib/auth': {
    requireSession: async () => ({
      user: { id: user, email: user + '@example.org', email_confirmed_at: 'yes' },
      profile: {},
    }),
  },
  '@/lib/agenda/payment': {
    live: () => false,
    accountReady: () => true, verifyMerchant: async()=>true,
    stripe: async (path, p) => {
      if (path === 'refunds') return { id: 're_1', status: 'succeeded', amount: 1000 };
      if (path.startsWith('accounts/'))
        return { charges_enabled: true, payouts_enabled: true, capabilities: { transfers: 'active' } };
      session = {
        id: 'cs_' + randomUUID(),
        amount_total: Number(p['line_items[0][price_data][unit_amount]']),
        metadata: { agenda_receipt: p['metadata[agenda_receipt]'], merchant: p['metadata[merchant]'] },
        client_reference_id: p.client_reference_id,
        livemode: false,
        currency: 'usd',
        payment_status: 'paid',
        payment_intent: 'pi_test',
        url: 'https://checkout.stripe.com/mock',
      };
      return session;
    },
  },
  '@/lib/connect-server': { safeEmail: (s) => s.includes('@'), validCardId: (id) => id.length === 36 },
};
function load(path) {
  const source = readFileSync(path + '.ts', 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const out = {};
  Function('exports', 'require', js)(out, (s) => mocks[s] ?? require(s));
  return out;
}
process.env.POSTGRES_URL = 'test';
process.env.PICHEA_AGENDA = '1';
mocks['@/lib/commerce'] = load('lib/commerce');
const core = (mocks['./core'] = mocks['@/lib/agenda/core'] = load('lib/agenda/core'));
const server = (mocks['@/lib/agenda/server'] = load('lib/agenda/server'));
const membership = (mocks['@/lib/agenda/membership'] = load('lib/agenda/membership'));
const { agendaAction } = load('app/actions/agenda');
const day = core.dayPlus(core.local(new Date()).slice(0, 10), 3);
async function submit(op, fields = {}, admin = true) {
  const f = new FormData();
  for (const [k, v] of Object.entries({ op, shop: 'salon', day, ...fields }))
    for (const part of [v].flat()) f.append(k, part);
  if (admin) f.set('admin', '1');
  try {
    await agendaAction(f);
  } catch (e) {
    return decodeURIComponent(e.message);
  }
  throw Error('missing redirect');
}
async function ok(...args) {
  assert.match(await submit(...args), /ok=1/);
}
try {
  await db.unsafe(`create role anon;create role authenticated;create table listings(id text primary key,owner_id uuid,name text,booking_mode text,status text,bookable boolean default true);
 create table bookings(listing_id text,date date,status text,time text,user_id uuid);
 create table listing_team(listing_id text,email text,user_id uuid);
 create table cc_merchants(owner_id uuid,live boolean,account text);
 insert into listings values ('salon','${owner}','Test','day','approved',true);
 insert into cc_merchants values ('${owner}',false,'acct_demo');
 insert into listing_team values ('salon','${emp}@example.org','${emp}');`);
  const migration = readFileSync('scripts/agenda.sql', 'utf8');
  await db.unsafe(migration);
  await db.unsafe(migration);
  await db`insert into agenda.merchant(owner_id,live,account) values (${owner},false,'acct_demo')`;
  const prof = {
    name: 'Mar',
    email: emp + '@example.org',
    commission: '25',
    days: [0, 1, 2, 3, 4, 5, 6],
    opens: '08:00',
    closes: '20:00',
    color: '#f52235',
    active: '1',
  };
  await ok('staff', prof);
  const staff = (await db`select id from agenda.staff`)[0].id;
  const svc = {
    name: 'Color',
    price: '30',
    duration: 60,
    buffer: 15,
    offset_min: 15,
    gap: 30,
    active: '1',
    assigned: staff,
  };
  await ok('service', svc);
  await ok('service', { ...svc, name: 'Corte', duration: 30, gap: 0, buffer: 0 });
  const [color, cut] = await db`select id from agenda.service order by name`;
  await ok('configure', { enabled: '1', lead: 0, cutoff: 1 });
  await assert.rejects(db`insert into bookings values ('salon',${day},'pending','10:00',${client})`);
  const revision = async () => (await db`select revision from agenda.shop`)[0].revision;
  const form = {
    staff,
    revision: await revision(),
    name: 'Test',
    main: color.id,
    time: '10:00',
    repeat: 1,
    weeks: 1,
    terms: 1,
  };
  user = client;
  const pair = await Promise.all([submit('new', form, false), submit('new', form, false)]);
  assert.equal(pair.filter((s) => s.includes('ok=1')).length, 1);
  const [visit] = await db`select * from agenda.visit`;
  assert.equal(visit.amount, 3000);
  assert.equal((await db`select * from agenda.outbox`).length, 3);
  await ok('move', { visit: visit.id, staff, time: '09:00' }, false);
  await ok('move', { visit: visit.id, staff, time: '10:00' }, false);
  const waitingUser = randomUUID();
  user = waitingUser;
  await ok('wait', form, false);
  user = owner;
  const short = { ...form, main: cut.id, time: '10:15' };
  await ok('new', short);
  assert.match(await submit('new', { ...short, time: '11:00' }), /ocupado/);
  assert.match(await submit('new', { ...short, day: core.dayPlus(day, -7), repeat: 2 }), /Revisa los datos/);
  await ok('new', { ...short, day: core.dayPlus(day, 7), time: '15:00' });
  assert.match(await submit('new', { ...short, time: '15:00', repeat: 2 }), /ocupado/);
  assert.equal((await db`select * from agenda.visit`).length, 3);
  await ok('move', { visit: visit.id, time: '13:00', staff });
  assert.equal((await db`select * from agenda.outbox where recipient=${waitingUser}`).length, 1);
  const cron = load('app/api/cron/agenda/route');
  process.env.CRON_SECRET = 'local-fixture';
  assert.equal((await cron.GET(new Request('https://example.invalid'))).status, 401);
  const sent = [];
  mocks['@/lib/auth'].notify = async (who) => sent.push(who);
  const request = new Request('https://example.invalid', {
    headers: { authorization: 'Bearer local-fixture' },
  });
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('{}', { status: 200 });
  process.env.AGENDA_FROM = 'test@example.org';
  process.env.RESEND_API_KEY = 'fixture';
  await cron.GET(request);
  await cron.GET(request);
  globalThis.fetch = realFetch;
  assert.equal(sent.filter((x) => x === waitingUser).length, 1);
  await ok('credit', { kind: 'gift', price: 20, expires: day, collected: 1 });
  const [{ code }] = await db`select code from agenda.credit`;
  await ok('pay', { visit: visit.id, method: 'Crédito', code, collected: 1 });
  assert.match(
    await submit('pay', { visit: visit.id, method: 'Crédito', code, prior: 2000, collected: 1 }),
    /inválido/,
  );
  await ok('pay', { visit: visit.id, method: 'Efectivo', prior: 2000, amount: 10, collected: 1 });
  await db`update agenda.visit set start_at=now()-interval '2 hours' where id=${visit.id}`;
  await ok('done', { visit: visit.id });
  const result = await server.view('salon', day, true);
  assert.ok(result.occupied.length);
  for (const [kind, time] of [
    ['membership', '08:00'],
    ['package', '08:30'],
  ]) {
    const email = kind + '@example.org';
    await ok('credit', { kind, email, price: '45', count: 3, item: cut.id, collected: 1, expires: day });
    const [pass] = await db`select * from agenda.credit where kind=${kind}`;
    await ok('new', { ...short, time, email });
    const [v] = await db`select id from agenda.visit where email=${email}`;
    await ok('pay', { visit: v.id, method: 'Crédito', code: pass.code, collected: 1, prior: 0 });
    assert.equal((await db`select remaining from agenda.credit where code=${pass.code}`)[0].remaining, 2);
  }
  await ok('block', { staff, time: '12:00', repeat: 1, length: 30, weeks: 1 });
  const [{ id: bid }] = await db`select id from agenda.visit where state='block'`;
  assert.match(await submit('new', { ...short, time: '12:00' }), /ocupado/);
  await ok('cancel', { visit: bid });
  await ok('new', { ...short, time: '12:00' });
  await ok('new', { ...short, time: '09:00', repeat: 3 });
  await ok('configure', { enabled: 1, boost: 1, lead: 0, cutoff: 24 });
  assert.equal((await server.boostResult(['salon'])).id, 'salon');
  assert.equal(await server.available('salon'), true);
  function component(path) {
    const source = readFileSync('components/' + path + '.tsx', 'utf8');
    const js = ts.transpileModule(source, {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText;
    const out = {};
    Function('exports', 'require', js)(out, (s) => mocks[s] ?? require(s));
    return out;
  }
  mocks['./agenda.module.css'] = {};
  mocks['@/app/actions/agenda'] = { agendaAction };
  mocks['./AgendaBooking'] = component('AgendaBooking');
  const comp = component('Agenda').default;
  const { renderToStaticMarkup } = require('react-dom/server');
  const html = async (admin) =>
    renderToStaticMarkup(
      await comp({ admin, params: Promise.resolve({ id: 'salon' }), searchParams: Promise.resolve({ day }) }),
    );
  const dashboard = await html(true);
  assert.ok(
    dashboard.includes('Cierre diario') && dashboard.includes('Mar') && dashboard.includes('Paquete'),
  );
  user = client;
  const page = await html(false);
  assert.ok(
    page.includes('Confirmar cita') &&
      !page.includes('Cierre diario') &&
      !page.includes(emp + '@example.org'),
  );
  console.log('PASS HTML dashboard and customer views');
  user = owner;
  await ok('service', { ...svc, item: color.id, deposit: 10 });
  user = client;
  const pay = { ...form, revision: await revision(), time: '16:00' };
  assert.match(await submit('new', pay, false), /checkout.stripe.com/);
  await assert.rejects(server.settleAgenda('checkout.session.completed', { ...session, amount_total: 5 }));
  await Promise.all([1, 2].map(() => server.settleAgenda('checkout.session.completed', session)));
  assert.equal(
    (await db`select paid from agenda.visit where id=${session.client_reference_id}`)[0].paid,
    1000,
  );
  user = owner;
  await ok('refund', { visit: session.client_reference_id, approve: 1 });
  assert.equal(
    (await db`select state from agenda.visit where id=${session.client_reference_id}`)[0].state,
    'cancelled',
  );
  user = client;
  assert.match(await submit('new', { ...pay, time: '18:00' }, false), /checkout.stripe.com/);
  await server.settleAgenda('checkout.session.expired', {
    ...session,
    payment_intent: null,
    payment_status: 'unpaid',
  });
  assert.equal(
    (await db`select state from agenda.visit where id=${session.client_reference_id}`)[0].state,
    'expired',
  );
  await assert.rejects(server.view('salon', day, true));
  user = emp;
  assert.equal((await server.view('salon', day, true)).credits.length, 0);
  assert.match(await submit('configure', { enabled: '1' }), /Activa primero/);
  assert.equal(core.contacts('nombre,email,telefono\n"Mar, Ana",ana@example.org,123')[0].name, 'Mar, Ana');
  user = owner;
  process.env.PICHEA_AGENDA_MONTHLY = 'test';
  await ok('newplan', { service: cut.id, amount: '70', units: 3 });
  const [plan] = await db`select * from agenda.plan`;
  user = client;
  const provider = mocks['@/lib/agenda/payment'];
  const baseStripe = provider.stripe;
  let sub,
    cs,
    inv,
    ending = false;
  const now = Math.floor(Date.now() / 1000);
  provider.stripe = async (path, body) => {
    if (path === 'checkout/sessions') {
      assert.equal(body.mode, 'subscription');
      assert.equal(body['subscription_data[transfer_data][destination]'], 'acct_demo');
      cs = {
        id: 'cs_m',
        livemode: false,
        subscription: 'sub_month',
        metadata: { bp_member: body.client_reference_id },
        client_reference_id: body.client_reference_id,
        url: 'https://checkout.stripe.com/mock',
      };
      sub = {
        id: cs.subscription,
        metadata: cs.metadata,
        livemode: false,
        transfer_data: { destination: 'acct_demo' },
        status: 'active',
      };
      inv = {
        id: 'in_1',
        livemode: false,
        status: 'paid',
        billing_reason: 'subscription_create',
        currency: 'usd',
        total: 7000,
        amount_paid: 7000,
        parent: { subscription_details: { subscription: sub.id, metadata: sub.metadata } },
        lines: { data: [{ amount: 7000, period: { start: now - 100, end: now + 30 * 86400 } }] },
      };
      return cs;
    }
    if (path === 'checkout/sessions/cs_m') return cs;
    if (path === 'subscriptions/sub_month') {
      if (body?.cancel_at_period_end) ending = true;
      return { ...sub, cancel_at_period_end: ending };
    }
    if (path.startsWith('invoices/')) return inv;
    return baseStripe(path, body);
  };
  assert.match(await submit('joinplan', { plan: plan.id }, false), /Confirma/);
  assert.match(await submit('joinplan', { plan: plan.id, recurring: 1 }, false), /checkout.stripe.com/);
  assert.match(await submit('joinplan', { plan: plan.id, recurring: 1 }, false), /pendiente/);
  const event = membership.membershipEvent;
  inv.amount_paid = 1;
  await assert.rejects(event('invoice.paid', inv));
  inv.amount_paid = 7000;
  await Promise.all([event('invoice.paid', inv), event('invoice.paid', inv)]);
  await event('checkout.session.completed', cs);
  const [member] = (await membership.monthlyView('salon', client, false)).memberships;
  assert.equal(member.remaining, 3);
  await ok('new', { ...short, time: '17:30', revision: await revision() }, false);
  const [booked] = await db`select * from agenda.visit where customer=${client} and state='confirmed'`;
  await ok('redeem', { visit: booked.id, member: member.id }, false);
  assert.equal((await membership.monthlyView('salon', client, false)).memberships[0].remaining, 2);
  await ok('cancel', { visit: booked.id }, false);
  assert.equal((await membership.monthlyView('salon', client, false)).memberships[0].remaining, 3);
  inv = {
    ...inv,
    id: 'in_2',
    billing_reason: 'subscription_cycle',
    lines: { data: [{ amount: 7000, period: { start: now + 30 * 86400, end: now + 60 * 86400 } }] },
  };
  await event('invoice.paid', inv);
  assert.equal((await db`select * from agenda.billing_cycle`).length, 2);
  assert.equal((await db`select * from agenda.receipt where method='Membresía Stripe'`).length, 2);
  user = waitingUser;
  assert.match(await submit('leaveplan', { member: member.id, cancelPlan: 1 }, false), /No se encontró/);
  user = client;
  await ok('leaveplan', { member: member.id, cancelPlan: 1 }, false);
  assert.equal((await membership.monthlyView('salon', client, false)).memberships[0].state, 'ending');
  await event('customer.subscription.deleted', sub);
  assert.equal((await membership.monthlyView('salon', client, false)).memberships.length, 0);
  console.log(
    'PASS monthly subscription, replay, authorization, redemption, reversal, renewal and cancellation',
  );
  console.log(
    'PASS · SQL, staff access, duplicate booking, processing, buffers, series rollback, movement, credit, cash, Stripe mock, replay, expiry and CSV',
  );
} finally {
  await db.end();
}
