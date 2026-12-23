// Temporary in-memory database only. Install @electric-sql/pglite in a disposable test environment.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const db = new PGlite();
const owner = randomUUID(),
  branch = randomUUID(),
  rev = randomUUID(),
  id = randomUUID();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create table listings(id text primary key,owner_id uuid,status text);
create table connect_accounts(listing_id text primary key,activated_owner_id uuid,enabled boolean);
grant select on listings,connect_accounts to service_role;insert into listings values ('store','${owner}','approved');
insert into connect_accounts values ('store','${owner}',true);`);
const sql = readFileSync('scripts/connect-commerce.sql', 'utf8');
await db.exec(sql);
await db.exec(sql);
await db.exec(`insert into cc_merchants values ('${owner}',false,'acct_test');
insert into cc_sites(listing,owner_id,published) values ('store','${owner}',true);
insert into cc_locations(id,listing,name,address,revision,catalog) values ('${branch}','store','A','PR','${rev}','[{"id":"coffee","stock":2}]'); set role service_role;`);
const order = {
  id,
  location: branch,
  listing: 'store',
  owner_id: owner,
  live: false,
  destination: 'acct_test',
  total: 500,
  fee: 0,
  details: { lines: [{ id: 'coffee', qty: 2, stock: 2 }] },
  checkout: 'cs_1',
};
const hold = (o, r = rev) => db.query('select cc_hold($1,$2)', [JSON.stringify(o), r]);
const state = async () => (await db.query('select catalog,revision from cc_locations')).rows[0];
const stock = async () => (await state()).catalog[0].stock;
const settle = (o, next, intent = null) =>
  db.query('select cc_settle($1,$2,$3,$4)', [o.id, o.checkout, next, intent]);
for (const bad of [
  { owner_id: randomUUID() },
  { listing: 'other' },
  { location: randomUUID() },
  { destination: 'acct_wrong' },
  { live: true },
])
  await assert.rejects(hold({ ...order, ...bad }));
const second = { ...order, id: randomUUID(), checkout: 'cs_2' };
const results = await Promise.allSettled([hold(order), hold(second)]);
assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
assert.equal(await stock(), 0);
const first = results[0].status === 'fulfilled' ? order : second;
await assert.rejects(hold({ ...second, id: randomUUID(), checkout: 'cs_3' }, (await state()).revision));
await assert.rejects(settle({ ...first, checkout: 'cs_other' }, 'expired'));
await settle(first, 'expired');
await settle(first, 'expired');
assert.equal(await stock(), 2);
const paid = { ...order, id: randomUUID(), checkout: 'cs_4' };
await hold(paid, (await state()).revision);
await settle(paid, 'received', 'pi_1');
await settle(paid, 'received', 'pi_1');
await assert.rejects(settle(paid, 'expired'));
await assert.rejects(settle(paid, 'refunded', 'pi_other'));
assert.equal(await stock(), 0);
await settle(paid, 'refunded', 'pi_1');
await settle(paid, 'refunded', 'pi_1');
assert.equal(await stock(), 2);
const pair = {
  ...order,
  id: randomUUID(),
  checkout: 'cs_5',
  details: { cartId: randomUUID(), lines: [{ id: 'coffee', qty: 1, stock: 2 }] },
};
await hold(pair);
await assert.rejects(hold({ ...pair, id: randomUUID(), checkout: 'cs_6' }));
assert.equal(await stock(), 1);
await hold({
  ...pair,
  id: randomUUID(),
  checkout: 'cs_7',
  details: { ...pair.details, cartId: randomUUID() },
});
assert.equal(await stock(), 0);
await db.exec('reset role; set role authenticated');
await assert.rejects(db.query('select * from cc_orders'));
await assert.rejects(hold(order));
await db.close();
console.log('OK: migration, tenant isolation, last stock race, expiry, payment, refund, replay, privileges');
