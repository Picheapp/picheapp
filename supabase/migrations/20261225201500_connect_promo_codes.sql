-- Códigos promocionales de PICHEA Connect (GRATIS2027). Solo crea cosas nuevas.
-- La misma definición vive en lib/connect-promo.ts (PROMO_SCHEMA) y se aplica con el botón
-- "Crear tablas de códigos" de /sistema/connect o con el primer uso en producción.

create table if not exists public.connect_promo_codes (
  code text primary key check (code ~ '^[A-Z0-9]{3,32}$'),
  label text not null default '' check (length(label) <= 80),
  max_active_cards integer not null default 1 check (max_active_cards between 1 and 1000),
  active boolean not null default true,
  expires_at timestamptz,
  max_uses integer check (max_uses is null or max_uses >= 1),
  uses integer not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.connect_promo_redemptions (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.connect_promo_codes(code) on delete cascade,
  listing_id text not null references public.listings(id) on delete cascade,
  owner_id uuid not null,
  created_at timestamptz not null default now(),
  unique (code, listing_id)
);
alter table public.connect_promo_codes enable row level security;
alter table public.connect_promo_redemptions enable row level security;
revoke all on public.connect_promo_codes, public.connect_promo_redemptions from public, anon, authenticated;
grant select, insert, update, delete on public.connect_promo_codes, public.connect_promo_redemptions to service_role;

-- GRATIS2027: una tarjeta activa (el plan Individual), se puede usar hasta el 31 de diciembre de 2027 (hora de PR).
insert into public.connect_promo_codes (code, label, max_active_cards, expires_at)
values ('GRATIS2027', 'Tarjeta digital gratis 2027', 1, '2028-01-01 04:00:00+00')
on conflict (code) do nothing;

-- El dueño se verifica con la sesión del servidor y otra vez aquí, con el negocio bloqueado.
create or replace function public.connect_redeem_promo(p_code text, p_listing_id text, p_actor uuid, p_slug text)
returns text language plpgsql set search_path = pg_catalog, public as $fn$
declare promo public.connect_promo_codes%rowtype; acc public.connect_accounts%rowtype; owner uuid; s text; n integer := 1;
begin
  if p_actor is null or p_code is null or p_listing_id is null then return 'invalid'; end if;
  select owner_id into owner from public.listings where id = p_listing_id for update;
  if owner is null or owner is distinct from p_actor then return 'not_owner'; end if;
  select * into promo from public.connect_promo_codes where code = p_code for update;
  if not found or not promo.active then return 'invalid'; end if;
  if promo.expires_at is not null and promo.expires_at <= now() then return 'expired'; end if;
  if exists (select 1 from public.connect_promo_redemptions where code = p_code and listing_id = p_listing_id) then return 'used'; end if;
  if promo.max_uses is not null and promo.uses >= promo.max_uses then return 'sold_out'; end if;
  select * into acc from public.connect_accounts where listing_id = p_listing_id for update;
  if found then
    if acc.enabled then return 'already'; end if;
    return 'paused'; -- una cuenta que el equipo apagó no se vuelve a encender con un código
  end if;
  s := coalesce(nullif(p_slug, ''), 'negocio');
  if s !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(s) > 60 or s = 'c' then s := 'negocio'; end if;
  while exists (select 1 from public.connect_accounts where public_slug = s) loop
    n := n + 1;
    if n > 500 then return 'slug'; end if;
    s := rtrim(left(coalesce(nullif(p_slug, ''), 'negocio'), 54), '-') || '-' || n;
    if s !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then s := 'negocio-' || n; end if;
  end loop;
  insert into public.connect_accounts (listing_id, activated_owner_id, public_slug, max_active_cards, enabled)
  values (p_listing_id, owner, s, promo.max_active_cards, true);
  insert into public.connect_promo_redemptions (code, listing_id, owner_id) values (p_code, p_listing_id, owner);
  update public.connect_promo_codes set uses = uses + 1 where code = p_code;
  return 'ok';
end;
$fn$;
revoke all on function public.connect_redeem_promo(text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.connect_redeem_promo(text, text, uuid, text) to service_role;
notify pgrst, 'reload schema';
