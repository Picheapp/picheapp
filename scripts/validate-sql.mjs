import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { migrate } from './schema.mjs';

// No network client or connection string. Stub Supabase-owned objects only.
const db = new PGlite({ extensions: { pgcrypto } });
try {
  await db.exec(`
    create role authenticated;
    create role anon;
    create role service_role;
    create schema auth;
    create schema storage;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    create table storage.objects(bucket_id text, name text);
    create table storage.buckets(id text primary key, name text, public boolean);
    create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1, '/')$$;
  `);
  for (let i=0; i<2; i++) {
    await db.transaction(async tx => {
      const sql = async (strings,...args) => (await tx.query(
        strings.reduce((q,s,i)=>q+(i ? '$'+i : '')+s,''),args
      )).rows;
      sql.unsafe = statement => tx.exec(statement);
      await migrate(sql);
    });
  }
  const {rows} = await db.query(`select relname,relrowsecurity from pg_class
    where relnamespace='public'::regnamespace and relname in ('bookings','payments','alert_queue','alert_preferences','listings')`);
  assert.equal(rows.length,5);
  assert(rows.every(r=>r.relrowsecurity));
  const result = await db.query("select has_function_privilege('anon','public.pichea_apply_payment(uuid,text)','EXECUTE') as allowed");
  assert.equal(result.rows[0].allowed,false);
  console.log('OK: schema twice, RLS and payment RPC grants');
} catch (error) {
  console.error(error.message, error.position, error.detail, error.where);
  process.exitCode = 1;
} finally { await db.close(); }
