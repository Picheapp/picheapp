-- Marca propia de PICHEA Connect. Solo añade: no cambia cuentas, tarjetas ni planes existentes.
-- Sin fila, o con allowed=false, la tarjeta sale con el diseño básico de Pichea.
create table if not exists public.connect_brands (
  listing_id text primary key references public.connect_accounts(listing_id) on delete cascade,
  allowed boolean not null default false,
  color text check (color ~ '^#[0-9a-f]{6}$'),
  logo_bg text check (logo_bg ~ '^#[0-9a-f]{6}$'),
  strip_mode text not null default 'logo' check (strip_mode in ('logo','photo')),
  logo_path text check (length(logo_path) <= 300),
  photo_path text check (length(photo_path) <= 300),
  updated_at timestamptz not null default now()
);
alter table public.connect_brands enable row level security;
revoke all on public.connect_brands from public, anon, authenticated;
grant select, insert, update, delete on public.connect_brands to service_role;

-- El Super Admin da o quita el permiso. Al quitarlo se conserva el diseño por si vuelve.
create or replace function public.connect_set_brand_access(p_listing_id text, p_allowed boolean)
returns boolean language plpgsql set search_path = pg_catalog, public as $$
begin
  if p_allowed is null then return false; end if;
  perform 1 from public.connect_accounts where listing_id = p_listing_id for update;
  if not found then return false; end if;
  insert into public.connect_brands(listing_id, allowed) values (p_listing_id, p_allowed)
  on conflict (listing_id) do update set allowed = excluded.allowed, updated_at = now();
  return true;
end;
$$;
revoke all on function public.connect_set_brand_access(text,boolean) from public, anon, authenticated;
grant execute on function public.connect_set_brand_access(text,boolean) to service_role;

-- El dueño guarda su diseño. Una imagen que no viene en p_data se queda como estaba.
create or replace function public.connect_save_brand(p_listing_id text, p_actor uuid, p_data jsonb)
returns boolean language plpgsql set search_path = pg_catalog, public as $$
declare owner uuid; entitled uuid;
begin
  if p_actor is null then return false; end if;
  select owner_id into owner from public.listings where id = p_listing_id for share;
  if owner is distinct from p_actor then return false; end if;
  select activated_owner_id into entitled from public.connect_accounts where listing_id = p_listing_id and enabled for update;
  if entitled is distinct from owner then return false; end if;
  update public.connect_brands set
    color = p_data->>'color', logo_bg = p_data->>'logo_bg', strip_mode = p_data->>'strip_mode',
    logo_path = coalesce(p_data->>'logo_path', logo_path), photo_path = coalesce(p_data->>'photo_path', photo_path),
    updated_at = now()
  where listing_id = p_listing_id and allowed;
  return found;
end;
$$;
revoke all on function public.connect_save_brand(text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.connect_save_brand(text,uuid,jsonb) to service_role;

-- Botón de cita de la tarjeta digital: texto en español e inglés. Sin href, lleva a las reservas de Pichea.
create table if not exists public.connect_booking (
  listing_id text primary key references public.connect_accounts(listing_id) on delete cascade,
  enabled boolean not null default false,
  label_es text not null check (length(btrim(label_es)) between 1 and 30),
  label_en text not null check (length(btrim(label_en)) between 1 and 30),
  href text check (length(href) <= 1024 and href ~ '^https://'),
  mode text not null default 'calendar' check (mode in ('calendar','pichea','link')),
  days smallint[] not null default '{1,2,3,4,5}' check (days <@ '{0,1,2,3,4,5,6}'::smallint[] and cardinality(days) between 1 and 7),
  start_min smallint not null default 540 check (start_min between 0 and 1425),
  end_min smallint not null default 1020 check (end_min between 15 and 1440),
  slot_min smallint not null default 60 check (slot_min in (15,30,45,60,90,120)),
  updated_at timestamptz not null default now(),
  check (end_min - start_min >= slot_min),
  check (mode <> 'link' or href is not null)
);
alter table public.connect_booking enable row level security;
revoke all on public.connect_booking from public, anon, authenticated;
grant select, insert, update, delete on public.connect_booking to service_role;

create or replace function public.connect_save_booking(p_listing_id text, p_actor uuid, p_data jsonb)
returns boolean language plpgsql set search_path = pg_catalog, public as $$
declare owner uuid; entitled uuid;
begin
  if p_actor is null then return false; end if;
  select owner_id into owner from public.listings where id = p_listing_id for share;
  if owner is distinct from p_actor then return false; end if;
  select activated_owner_id into entitled from public.connect_accounts where listing_id = p_listing_id and enabled for update;
  if entitled is distinct from owner then return false; end if;
  insert into public.connect_booking(listing_id, enabled, label_es, label_en, href, mode, days, start_min, end_min, slot_min)
  values (p_listing_id, (p_data->>'enabled')::boolean, p_data->>'label_es', p_data->>'label_en', p_data->>'href', p_data->>'mode',
    array(select jsonb_array_elements_text(p_data->'days')::smallint), (p_data->>'start_min')::smallint, (p_data->>'end_min')::smallint, (p_data->>'slot_min')::smallint)
  on conflict (listing_id) do update set enabled = excluded.enabled, label_es = excluded.label_es, label_en = excluded.label_en,
    href = excluded.href, mode = excluded.mode, days = excluded.days, start_min = excluded.start_min, end_min = excluded.end_min,
    slot_min = excluded.slot_min, updated_at = now();
  return true;
end;
$$;
revoke all on function public.connect_save_booking(text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.connect_save_booking(text,uuid,jsonb) to service_role;

-- Solicitudes de la página /tarjeta-digital.
create table if not exists public.connect_leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 100),
  business text not null check (length(btrim(business)) between 1 and 120),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (length(email) <= 254),
  plan text check (length(plan) <= 60),
  source text check (length(source) <= 120),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists connect_leads_recent on public.connect_leads (created_at desc);
alter table public.connect_leads enable row level security;
revoke all on public.connect_leads from public, anon, authenticated;
grant select, insert, update, delete on public.connect_leads to service_role;

-- Citas pedidas desde el calendario de la tarjeta. Dos personas no pueden tomar la misma hora.
create table if not exists public.connect_appointments (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.connect_accounts(listing_id) on delete cascade,
  card_id uuid references public.connect_cards(id) on delete set null,
  starts_at timestamptz not null,
  minutes smallint not null,
  name text not null check (length(btrim(name)) between 1 and 100),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  note text check (length(note) <= 500),
  status text not null default 'new' check (status in ('new','confirmed','cancelled')),
  created_at timestamptz not null default now()
);
create unique index if not exists connect_appointments_slot on public.connect_appointments (listing_id, starts_at) where status <> 'cancelled';
create index if not exists connect_appointments_phone on public.connect_appointments (phone, created_at desc);
alter table public.connect_appointments enable row level security;
revoke all on public.connect_appointments from public, anon, authenticated;
grant select, insert, update, delete on public.connect_appointments to service_role;

create or replace function public.connect_book(p_card_id uuid, p_starts timestamptz, p_name text, p_phone text, p_note text)
returns text language plpgsql set search_path = pg_catalog, public as $$
declare shop text; b public.connect_booking%rowtype; wall timestamp; minute_of_day integer;
begin
  select listing_id into shop from public.connect_public_cards where id = p_card_id;
  if shop is null then return 'closed'; end if;
  select * into b from public.connect_booking where listing_id = shop and enabled and mode = 'calendar' for update;
  if not found then return 'closed'; end if;
  wall := p_starts at time zone 'America/Puerto_Rico';
  minute_of_day := extract(hour from wall)::integer * 60 + extract(minute from wall)::integer;
  if extract(second from wall) <> 0 or p_starts < now() + interval '1 hour' or p_starts > now() + interval '61 days'
    or not (extract(dow from wall)::smallint = any(b.days)) or minute_of_day < b.start_min
    or minute_of_day + b.slot_min > b.end_min or (minute_of_day - b.start_min) % b.slot_min <> 0 then return 'closed'; end if;
  if (select count(*) from public.connect_appointments where phone = p_phone and created_at > now() - interval '1 day') >= 3 then return 'limit'; end if;
  -- Si el dueño cambia la duración, una cita vieja puede ocupar parte de una hora nueva.
  if exists (select 1 from public.connect_appointments a where a.listing_id = shop and a.status <> 'cancelled'
    and a.starts_at < p_starts + make_interval(mins => b.slot_min) and a.starts_at + make_interval(mins => a.minutes) > p_starts) then return 'taken'; end if;
  insert into public.connect_appointments(listing_id, card_id, starts_at, minutes, name, phone, note)
  values (shop, p_card_id, p_starts, b.slot_min, p_name, p_phone, nullif(btrim(p_note), ''));
  return 'ok';
end;
$$;
revoke all on function public.connect_book(uuid,timestamptz,text,text,text) from public, anon, authenticated;
grant execute on function public.connect_book(uuid,timestamptz,text,text,text) to service_role;

create or replace function public.connect_set_appointment(p_id uuid, p_actor uuid, p_status text)
returns boolean language plpgsql set search_path = pg_catalog, public as $$
begin
  if p_actor is null or p_status not in ('confirmed','cancelled') then return false; end if;
  update public.connect_appointments a set status = p_status from public.listings l
  where a.id = p_id and l.id = a.listing_id and l.owner_id = p_actor and a.status <> 'cancelled';
  return found;
end;
$$;
revoke all on function public.connect_set_appointment(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.connect_set_appointment(uuid,uuid,text) to service_role;

-- Página de la tarjeta: portada, foto, biografía, enlaces ordenados y estilo.
create table if not exists public.connect_profiles (
  card_id uuid primary key references public.connect_cards(id) on delete cascade,
  avatar_path text check (length(avatar_path) <= 300),
  cover_path text check (length(cover_path) <= 300),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 32768),
  updated_at timestamptz not null default now()
);
alter table public.connect_profiles enable row level security;
revoke all on public.connect_profiles from public, anon, authenticated;
grant select, insert, update, delete on public.connect_profiles to service_role;

create or replace function public.connect_save_profile(p_card_id uuid, p_actor uuid, p_data jsonb, p_avatar text, p_cover text)
returns boolean language plpgsql set search_path = pg_catalog, public as $$
declare shop text;
begin
  select a.listing_id into shop from public.connect_cards c join public.connect_accounts a on a.listing_id = c.listing_id
    join public.listings l on l.id = a.listing_id
  where c.id = p_card_id and a.enabled and p_actor is not null and l.owner_id = p_actor and a.activated_owner_id = p_actor for update of a;
  if shop is null then return false; end if;
  insert into public.connect_profiles(card_id, data, avatar_path, cover_path) values (p_card_id, p_data, p_avatar, p_cover)
  on conflict (card_id) do update set data = excluded.data, avatar_path = excluded.avatar_path, cover_path = excluded.cover_path, updated_at = now();
  return true;
end;
$$;
revoke all on function public.connect_save_profile(uuid,uuid,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.connect_save_profile(uuid,uuid,jsonb,text,text) to service_role;

-- Visitas y toques por día. No guarda quién fue.
create table if not exists public.connect_stats (
  card_id uuid not null references public.connect_cards(id) on delete cascade,
  day date not null,
  item text not null check (length(item) between 1 and 40),
  hits integer not null default 0,
  primary key (card_id, day, item)
);
alter table public.connect_stats enable row level security;
revoke all on public.connect_stats from public, anon, authenticated;
grant select, insert, update, delete on public.connect_stats to service_role;

create or replace function public.connect_hit(p_card_id uuid, p_item text)
returns void language sql set search_path = pg_catalog, public as $$
  insert into public.connect_stats(card_id, day, item, hits)
  select id, (now() at time zone 'America/Puerto_Rico')::date, p_item, 1 from public.connect_public_cards where id = p_card_id
  on conflict (card_id, day, item) do update set hits = public.connect_stats.hits + 1;
$$;
revoke all on function public.connect_hit(uuid,text) from public, anon, authenticated;
grant execute on function public.connect_hit(uuid,text) to service_role;
