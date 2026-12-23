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
  updated_at timestamptz not null default now()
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
  insert into public.connect_booking(listing_id, enabled, label_es, label_en, href)
  values (p_listing_id, (p_data->>'enabled')::boolean, p_data->>'label_es', p_data->>'label_en', p_data->>'href')
  on conflict (listing_id) do update set enabled = excluded.enabled, label_es = excluded.label_es,
    label_en = excluded.label_en, href = excluded.href, updated_at = now();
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
