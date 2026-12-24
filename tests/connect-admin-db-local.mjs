// Optional integration fixture: node tests/connect-admin-db-local.mjs with @electric-sql/pglite@0.3.14 installed.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
const pg = await PGlite.create();
try {
 const ver=(await pg.query('show server_version')).rows[0].server_version;console.log('Isolated in-memory PostgreSQL',ver);
 const sys='00000000-0000-0000-0000-000000000101',owner='00000000-0000-0000-0000-000000000102',regular='00000000-0000-0000-0000-000000000103',banned='00000000-0000-0000-0000-000000000104';
 const existing='00000000-0000-0000-0000-000000000105',unrelated='00000000-0000-0000-0000-000000000106';
 await pg.exec(`create role anon; create role authenticated; create role service_role bypassrls;
 create table public.listings(id text primary key,owner_id uuid,status text,name text,photo_url text,plan text,plan_until timestamptz);
 create table public.profiles(id uuid primary key,role text not null,email text,banned boolean not null default false);
 create table public.audit_log(id bigserial primary key,actor text,action text not null,target text,created_at timestamptz default now());
 grant all on public.listings,public.profiles to service_role;
 grant insert,select on public.audit_log to service_role;
 grant usage on sequence public.audit_log_id_seq to service_role;`);
 for (const name of ["20261219011900_connect_pilot.sql","20261219013900_connect_editor_catalog.sql","20261224110000_connect_admin_card_editor.sql"]) {
   await pg.exec(await readFile(new URL('../supabase/migrations/'+name, import.meta.url),'utf8'));
 }
 for(const row of [[sys,'sysadmin','sys@example.test',false],[owner,'business','owner@example.test',false],[regular,'admin','admin@example.test',false],[banned,'sysadmin','banned@example.test',true]])await pg.query('insert into public.profiles values ($1,$2,$3,$4)',row);
 await pg.query("insert into public.listings values ('fake-biz',$1,'approved','Fake',null,'premium','2030-01-01'),('other-biz',$1,'approved','Other',null,'free',null)",[owner]);
 await pg.query("insert into public.connect_accounts(listing_id,activated_owner_id,public_slug,max_active_cards,enabled) values ('fake-biz',$1,'fake',9,true),('other-biz',$1,'other',1,true)",[owner]);
 await pg.query("insert into public.connect_cards(id,listing_id,slug,name,is_public,photo_url,quick_links) values ($1,'fake-biz','existing','Original',true,'https://fake.example/a.jpg','[{\"label\":\"keep\",\"href\":\"https://fake.example/\"}]'),($2,'other-biz','unrelated','Other',true,null,'[]')",[existing,unrelated]);
 const call=async(actor,cardId,data={},slug='fake-biz')=>(await pg.query('select public.connect_admin_save_card($1,$2,$3,$4::jsonb) as id',[actor,slug,cardId,JSON.stringify(data)])).rows[0].id;
 for(const role of ['anon','authenticated']){await pg.exec('set role '+role);await assert.rejects(call(sys,null,{slug:'denied',name:'No'}),/permission denied/);await pg.exec('reset role');}
 await pg.exec('set role service_role');
 for(const actor of [owner,regular,banned,'00000000-0000-0000-0000-000000000199'])assert.equal(await call(actor,null,{slug:'denied',name:'No'}),null);
 assert.equal(await call(sys,unrelated,{name:'No'}),null);
 const id=await call(sys,null,{slug:'draft',name:'Draft',is_public:true});assert.match(id,/^[a-f0-9-]{36}$/);
 assert.equal(await call(sys,existing,{name:'Edited',job_title:'Manager',work_email:'public@example.test',is_public:false,slug:'cannot-change',photo_url:'https://bad.example',quick_links:[]}),existing);
 const oo=await pg.query("select id,slug,name,job_title,work_email,is_public,photo_url,quick_links from connect_cards where id in ($1,$2) order by name",[existing,id]);
 assert.deepEqual(oo.rows.map(x=>[x.name,x.slug,x.is_public]),[['Draft','draft',false],['Edited','existing',true]]);
 assert.equal(oo.rows[1].job_title,'Manager');assert.equal(oo.rows[1].work_email,'public@example.test');assert.equal(oo.rows[1].photo_url,'https://fake.example/a.jpg');assert.equal(oo.rows[1].quick_links.length,1);
 const audit=await pg.query('select actor,action,target from audit_log order by id');
 assert.deepEqual(audit.rows.map(a=>[a.actor,a.action,a.target]),[['sys@example.test','connect.admin.card.create_draft','fake-biz/'+id],['sys@example.test','connect.admin.card.edit','fake-biz/'+existing]]);
 const listing=(await pg.query("select owner_id,plan,plan_until from listings where id='fake-biz'")).rows[0];assert.equal(listing.owner_id,owner);assert.equal(listing.plan,'premium');assert.equal(listing.plan_until.toISOString(),'2030-01-01T00:00:00.000Z');
 const account=(await pg.query("select activated_owner_id,public_slug,max_active_cards,enabled from connect_accounts where listing_id='fake-biz'")).rows[0];assert.deepEqual(account,{activated_owner_id:owner,public_slug:'fake',max_active_cards:9,enabled:true});
 await pg.exec('reset role; revoke insert on public.audit_log from service_role; set role service_role;');
 await assert.rejects(call(sys,existing,{name:'Rollback'}),/permission denied/);
 assert.equal((await pg.query('select name from connect_cards where id=$1',[existing])).rows[0].name,'Edited');
 await pg.exec("reset role; update connect_accounts set enabled=false where listing_id='fake-biz'; set role service_role;");
 assert.equal(await call(sys,existing,{name:'Disabled'}),null);
 assert.equal(await call(sys,null,{slug:'disabled',name:'No'}),null);
 await pg.exec("reset role; update connect_accounts set enabled=true where listing_id='fake-biz'; update listings set owner_id='00000000-0000-0000-0000-000000000103' where id='fake-biz'; set role service_role;");
 assert.equal(await call(sys,existing,{name:'Transfer'}),null);
 assert.equal(await call(sys,null,{slug:'transferred',name:'No'}),null);

 console.log('PASS: private draft, scoped edit, role and account checks, transactional audit, membership and public-state preservation');
} finally {
 await pg.close();
}
