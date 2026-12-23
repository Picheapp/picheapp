-- Run after Connect + Digital Card. Only the server can access commerce data.
create table if not exists public.cc_sites(
 listing text primary key references public.connect_accounts(listing_id),
 owner_id uuid not null, published boolean not null default false,
 headline text not null default '', cover text not null default '', external_url text not null default '',
 color text not null default '#F52235', layout text not null default 'classic'
);
create table if not exists public.cc_merchants(
 owner_id uuid not null, live boolean not null, account text unique not null,
 primary key(owner_id,live)
);
create table if not exists public.cc_locations(
 id uuid primary key default gen_random_uuid(), listing text not null references public.cc_sites(listing),
 name text not null, address text not null, hours text not null default '', staff text[] not null default '{}',
 modes text[] not null default '{Recogido}', tax int not null default 0 check(tax between 0 and 3000),
 active boolean not null default true, revision uuid not null default gen_random_uuid(),
 edit_token uuid not null default gen_random_uuid(), catalog jsonb not null default '[]', unique(listing,id)
);
create table if not exists public.cc_orders(
 id uuid primary key, listing text not null, location uuid not null, owner_id uuid not null,
 live boolean not null, destination text not null, fee int not null, total int not null check(total between 50 and 99999999),
 details jsonb not null, state text not null default 'pending', checkout text unique, intent text unique,
 created_at timestamptz not null default now(), foreign key(listing,location) references public.cc_locations(listing,id)
);
create unique index if not exists cc_cart_once on public.cc_orders(location,(details->>'cartId'));
create index if not exists cc_queue on public.cc_orders(location,live,created_at desc);
do $$ declare t text; begin
 foreach t in array array['cc_sites','cc_merchants','cc_locations','cc_orders'] loop
 execute format('alter table public.%I enable row level security', t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update on public.%I to service_role',t);
 end loop;
end $$;

-- Optimistic concurrency: price, tax, mode and quantities were computed on the
-- server from the same revision. Serialize purchases and edits per location.
create or replace function public.cc_hold(p_order jsonb,p_revision uuid)
returns uuid language plpgsql set search_path = public, pg_temp as $$
declare loc cc_locations; ord cc_orders; item jsonb; pos int; remaining int;
begin
 ord:=jsonb_populate_record(null::cc_orders,p_order);
 select * into loc from cc_locations where id=ord.location and listing=ord.listing and active for update;
 if not found or loc.revision<>p_revision or p_revision is null or not exists(
 select 1 from cc_sites s join connect_accounts a on a.listing_id=s.listing
 join listings l on l.id=s.listing join cc_merchants m on m.owner_id=s.owner_id
 where s.listing=ord.listing and s.published and a.enabled and a.activated_owner_id=l.owner_id
 and l.status='approved' and l.owner_id=s.owner_id and s.owner_id=ord.owner_id
 and m.live=ord.live and m.account=ord.destination
 ) then raise exception 'stale'; end if;
 for item in select * from jsonb_array_elements(ord.details->'lines') loop
 select idx-1 into pos from jsonb_array_elements(loc.catalog) with ordinality v(rowdata,idx)
 where rowdata->>'id'=item->>'id';
 if pos is null or (item->>'qty')::int not between 1 and 50 then raise exception 'invalid line'; end if;
 remaining:=(loc.catalog->pos->>'stock')::int-(item->>'qty')::int;
 if remaining<0 then raise exception 'stock'; end if;
 if remaining is not null then
 loc.catalog:=jsonb_set(loc.catalog,array[pos::text,'stock'],to_jsonb(remaining));
 end if;
 end loop;
 update cc_locations set catalog=loc.catalog,edit_token=gen_random_uuid() where id=loc.id;
 insert into cc_orders(id,listing,location,owner_id,live,destination,fee,total,details,checkout)
 values(ord.id,ord.listing,ord.location,ord.owner_id,ord.live,ord.destination,ord.fee,ord.total,ord.details,ord.checkout);
 return ord.id;
end $$;

create or replace function public.cc_settle(p_id uuid,p_checkout text,p_next text,p_intent text)
returns boolean language plpgsql set search_path = public, pg_temp as $$
declare o cc_orders; loc cc_locations; item jsonb; pos int; remaining int;
begin
 select * into o from cc_orders where id=p_id for update;
 if not found or o.checkout is distinct from p_checkout then raise exception 'checkout mismatch'; end if;
 if o.state=p_next then return false; end if;
 if p_next='received' and o.state<>'pending' and o.intent=p_intent then return false; end if;
 if not ((o.state='pending' and p_next='expired') or
 (o.state='pending' and p_next='received' and p_checkout is not null and p_intent is not null) or
 (o.state in ('received','accepted','preparing','ready','delivered') and p_next='refunded' and o.intent=p_intent))
 then raise exception 'invalid transition'; end if;
 if p_next='expired' or (p_next='refunded' and o.state in ('received','accepted')) then
 select * into loc from cc_locations where id=o.location for update;
 for item in select * from jsonb_array_elements(o.details->'lines') loop
 select idx-1 into pos from jsonb_array_elements(loc.catalog) with ordinality v(rowdata,idx) where rowdata->>'id'=item->>'id';
 remaining:=(loc.catalog->pos->>'stock')::int+(item->>'qty')::int;
 if remaining is not null and (item->>'stock') is not null then
 loc.catalog:=jsonb_set(loc.catalog,array[pos::text,'stock'],to_jsonb(remaining));
 end if;
 end loop;
 update cc_locations set catalog=loc.catalog,edit_token=gen_random_uuid() where id=loc.id;
 end if;
 update cc_orders set state=p_next,intent=p_intent where id=p_id;
 return true;
end $$;
revoke all on function public.cc_hold(jsonb,uuid),public.cc_settle(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.cc_hold(jsonb,uuid),public.cc_settle(uuid,text,text,text) to service_role;
