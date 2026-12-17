// Isolated in-process PostgreSQL, no credentials, sockets, database URLs, or Stripe calls.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const module = process.env.PICHEA_PGLITE_MODULE || '@electric-sql/pglite';
const { PGlite } = await import(module);
const sql = await readFile(new URL('./stripe-settlement.sql', import.meta.url), 'utf8');
const buyer = '00000000-0000-4000-8000-000000000001';
const payment = '00000000-0000-4000-8000-000000000002';
const order = '00000000-0000-4000-8000-000000000003';
const sid = 'cs_test_Mock1337';

const fixture = async () => {
  const db = new PGlite();
  await db.exec(
    'create role anon; create role authenticated; create role service_role;' +
    'create table payments (id uuid primary key, user_id uuid, provider text, amount numeric, currency text, status text, kind text, ref text, provider_ref text);' +
    'create table orders (id uuid primary key, buyer_id uuid, total numeric, paid bool, status text);' +
    'create table tickets (id uuid primary key, user_id uuid, amount numeric, status text);' +
    'create table classifieds (id uuid primary key, owner_id uuid, boosted bool, status text);' +
    'create table ad_campaigns (id uuid primary key, owner_id uuid, status text, starts date, ends date, days int, budget numeric);' +
    'create table listings (id text primary key, owner_id uuid, plan text, featured bool, plan_until timestamptz);' +
    'create table profiles (id uuid primary key, points int, role text);' +
    'create table notifications (user_id uuid, text text, href text);' +
    'grant select, insert, update on all tables in schema public to service_role;');
  await db.exec(sql);
  await db.exec(sql);
  await db.query("insert into profiles values ($1,0,'user')", [buyer]);
  await db.query("insert into orders values ($1,$2,1,false,'pending')", [order,buyer]);
  await db.query("insert into payments values ($1,$2,'stripe',1,'usd','pending','order',$3,null,$4,false)", [payment,buyer,order,sid]);
  return db;
};

const settle = async (db, overrides = {}) => {
  const o = { payment, sid, live: false, amount: 100, currency: 'usd', ...overrides };
  const { rows } = await db.query(
    'select public.pichea_settle_stripe_checkout($1,$2,$3,$4,$5) as result',
    [o.payment,o.sid,o.live,o.amount,o.currency]);
  return rows[0].result;
};
const state = async (db) => (await db.query(
  'select payments.status, orders.paid, profiles.points, (select count(*)::int from notifications) as notices ' +
  'from payments cross join orders cross join profiles')).rows[0];

test('signed payload settlement at $1 applies one payment, order and notice; repeated events are no-ops', async () => {
  const db = await fixture();
  try {
    await db.exec('set role service_role');
    assert.equal(await settle(db), 'paid');
    assert.equal(await settle(db), 'duplicate');
    assert.deepEqual(await state(db), { status: 'paid', paid: true, points: 1, notices: 1 });
  } finally { await db.close(); }
});

test('incorrect binding, amount or mode never writes, and client roles cannot execute settlement', async () => {
  const db = await fixture();
  try {
    assert.equal(await settle(db, { sid: 'cs_test_Unbound' }), 'mismatch');
    assert.equal(await settle(db, { amount: 200 }), 'mismatch');
    assert.equal(await settle(db, { live: true }), 'mismatch');
    assert.equal(await settle(db, { currency: 'eur' }), 'mismatch');
    for (const role of ['anon','authenticated']) {
      await db.exec('set role ' + role);
      await assert.rejects(settle(db), /permission denied for function/);
      await db.exec('reset role');
    }
    assert.deepEqual(await state(db), { status: 'pending', paid: false, points: 0, notices: 0 });
  } finally { await db.close(); }
});

test('fulfillment is atomic: failure inserting the notice rolls back the order, points and payment', async () => {
  const db = await fixture();
  try {
    await db.exec('alter table notifications add constraint fixture_error check (false)');
    await assert.rejects(settle(db), /fixture_error/);
    assert.deepEqual(await state(db), { status: 'pending', paid: false, points: 0, notices: 0 });
    await db.exec('alter table notifications drop constraint fixture_error');
    assert.equal(await settle(db), 'paid');
  } finally { await db.close(); }
});

test('Stripe only settles marked ads; migration backfills historical Stripe campaign markers', async () => {
  const db = await fixture();
  try {
    await db.query("insert into ad_campaigns (id,owner_id,status,days,budget) values ($1,$2,'pending',7,1)", [order,buyer]);
    await db.query("update payments set kind='ad' where id=$1", [payment]);
    assert.equal(await settle(db), 'ineligible');
    assert.equal((await db.query('select status from ad_campaigns')).rows[0].status, 'pending');
    await db.exec(sql);
    assert.equal((await db.query('select stripe_checkout_required from ad_campaigns')).rows[0].stripe_checkout_required, true);
    assert.equal(await settle(db), 'paid');
    assert.equal((await db.query('select status from ad_campaigns')).rows[0].status, 'active');
  } finally { await db.close(); }
});
