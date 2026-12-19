import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
test('the server can register and update a browser, but browser roles cannot read push data', async () => {
 const pg=new PGlite();
 const uid='00000000-0000-0000-0000-000000000111';
 try {
  await pg.exec('create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key);');
  await pg.query('insert into auth.users values ($1)',[uid]);
  const sql=await readFile('supabase/migrations/20261219072900_push_subscriptions.sql','utf8');
  await pg.exec(sql);
  await pg.exec(sql);
  await pg.exec('set role service_role');
  const upsert="insert into public.push_subscriptions(user_id,kind,endpoint,keys,platform,user_agent) values ($1,'web','https://example.invalid/demo','{\"p256dh\":\"fixture\",\"auth\":\"fixture\"}','web',$2) on conflict(endpoint) do update set user_agent=excluded.user_agent";
  await pg.query(upsert,[uid,'one']);
  await pg.query(upsert,[uid,'two']);
  const rows=(await pg.query('select user_agent from public.push_subscriptions')).rows;
  assert.deepEqual(rows,[{user_agent:'two'}]);
  await pg.exec('reset role; set role authenticated');
  await assert.rejects(pg.query('select endpoint from public.push_subscriptions'),/permission denied/);
  await pg.exec('reset role; set role anon');
  await assert.rejects(pg.query('select endpoint from public.push_subscriptions'),/permission denied/);
 } finally { await pg.close() }
});
