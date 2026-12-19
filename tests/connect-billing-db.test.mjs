import {PGlite} from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
const owner='00000000-0000-0000-0000-000000000111', other='00000000-0000-0000-0000-000000000222';
test('checkout state locks duplicate attempts, snapshots plan cents, and denies client or another owner',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec("create role anon; create role authenticated; create role service_role bypassrls; create table public.listings(id text primary key, owner_id uuid, status text, name text, photo_url text); grant all on public.listings to service_role;");
  for(const path of ['20261219011900_connect_pilot.sql','20261219013900_connect_editor_catalog.sql','20261219072600_connect_billing_attempts.sql']) await pg.exec(await readFile('supabase/migrations/'+path,'utf8'));
  await pg.query("insert into public.listings(id,owner_id,status,name) values ('demo',$1,'approved','Demo')",[owner]);
  await pg.exec("set role service_role");
  const open=async (actor,plan)=> (await pg.query("select public.connect_begin_checkout('demo',$1,$2) as pending", [actor,plan])).rows[0].pending;
  assert.equal(await open(other,'business'),null);
  assert.equal(await open(owner,'enterprise'),null);
  const original=await open(owner,'business');assert.equal(original.cents,1999);assert.equal(original.seats,5);
  await pg.exec("update public.connect_plans set monthly_cents=2499 where slug='business'");
  assert.deepEqual(await open(owner,'business'),original);
  assert.equal(await open(owner,'professional'),null);
  await pg.exec('reset role; set role authenticated');
  await assert.rejects(open(owner,'business'),/permission denied/);
 }finally{await pg.close()}
});
