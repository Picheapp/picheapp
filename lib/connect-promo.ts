import { db, notify } from '@/lib/auth';

// Códigos promocionales de PICHEA Connect (por ejemplo GRATIS2027): activan la tarjeta digital
// de un negocio sin cobro y sin activación manual. Todo pasa del lado del servidor.
// Las tablas solo se crean (if not exists): no borran ni cambian datos que ya existen.

export const PROMO_SCHEMA = `
  create table if not exists public.connect_promo_codes (
    code text primary key check (code ~ '^[A-Z0-9]{3,32}$'),
    label text not null default '' check (length(label) <= 80),
    max_active_cards integer not null default 1 check (max_active_cards between 1 and 1000),
    active boolean not null default true,
    expires_at timestamptz,
    max_uses integer check (max_uses is null or max_uses >= 1),
    uses integer not null default 0,
    free_days integer not null default 365 check (free_days between 1 and 3650),
    created_at timestamptz not null default now()
  );
  alter table public.connect_promo_codes add column if not exists free_days integer not null default 365 check (free_days between 1 and 3650);
  create table if not exists public.connect_promo_redemptions (
    id uuid primary key default gen_random_uuid(),
    code text not null references public.connect_promo_codes(code) on delete cascade,
    listing_id text not null references public.listings(id) on delete cascade,
    owner_id uuid not null,
    free_until timestamptz,
    ended_at timestamptz,
    created_at timestamptz not null default now(),
    unique (code, listing_id)
  );
  alter table public.connect_promo_redemptions add column if not exists free_until timestamptz;
  alter table public.connect_promo_redemptions add column if not exists ended_at timestamptz;
  create index if not exists connect_promo_redemptions_due on public.connect_promo_redemptions (free_until) where ended_at is null;
  alter table public.connect_promo_codes enable row level security;
  alter table public.connect_promo_redemptions enable row level security;
  revoke all on public.connect_promo_codes, public.connect_promo_redemptions from public, anon, authenticated;
  grant select, insert, update, delete on public.connect_promo_codes, public.connect_promo_redemptions to service_role;

  -- GRATIS2027: una tarjeta activa (el plan Individual), gratis por 1 año desde que cada negocio lo usa. El código no vence.
  insert into public.connect_promo_codes (code, label, max_active_cards, free_days)
  values ('GRATIS2027', 'Tarjeta digital 1 año gratis', 1, 365)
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
    insert into public.connect_promo_redemptions (code, listing_id, owner_id, free_until)
    values (p_code, p_listing_id, owner, now() + make_interval(days => promo.free_days));
    update public.connect_promo_codes set uses = uses + 1 where code = p_code;
    return 'ok';
  end;
  $fn$;
  revoke all on function public.connect_redeem_promo(text, text, uuid, text) from public, anon, authenticated;
  grant execute on function public.connect_redeem_promo(text, text, uuid, text) to service_role;

  -- Cuando termina el tiempo gratis, Connect se apaga para ese negocio (una sola vez).
  -- Si después el equipo lo vuelve a activar a mano, se queda activo.
  create or replace function public.connect_end_free_promos()
  returns table (listing_id text, owner_id uuid) language plpgsql set search_path = pg_catalog, public as $fn$
  begin
    return query
    with due as (
      update public.connect_promo_redemptions r set ended_at = now()
      where r.ended_at is null and r.free_until is not null and r.free_until <= now()
      returning r.listing_id, r.owner_id
    ), off as (
      update public.connect_accounts a set enabled = false
      from due where a.listing_id = due.listing_id and a.activated_owner_id = due.owner_id
      returning a.listing_id
    )
    select due.listing_id, due.owner_id from due;
  end;
  $fn$;
  revoke all on function public.connect_end_free_promos() from public, anon, authenticated;
  grant execute on function public.connect_end_free_promos() to service_role;
  notify pgrst, 'reload schema';
`;

export { normalizePromo, validPromo, slugFor } from '@/lib/connect-promo-code';

export type PromoResult = 'ok' | 'invalid' | 'expired' | 'used' | 'sold_out' | 'already' | 'paused' | 'not_owner' | 'slug' | 'error';

export const promoMessages: Record<Exclude<PromoResult, 'ok'>, string> = {
  invalid: 'Ese código no existe o ya no está activo. Revisa cómo lo escribiste.',
  expired: 'Ese código ya venció.',
  used: 'Este negocio ya usó ese código.',
  sold_out: 'Ese código ya llegó a su límite de usos.',
  already: 'Este negocio ya tiene su tarjeta digital activa.',
  paused: 'Este negocio tiene Connect en pausa. Escríbenos por WhatsApp y te ayudamos.',
  not_owner: 'Solo el dueño del negocio puede activar su tarjeta.',
  slug: 'No pudimos crear el enlace de tu negocio. Escríbenos por WhatsApp y te ayudamos.',
  error: 'No pudimos activar tu código ahora. Intenta otra vez en un momento.',
};

/** Crea las tablas y la función de los códigos. Lo usa el botón de /sistema/connect y el primer uso en producción. */
export async function applyPromoSchema(): Promise<string | null> {
  const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || process.env.DATABASE_URL || '';
  if (!url) return 'No hay conexión a la base de datos (POSTGRES_URL).';
  const { default: postgres } = await import('postgres');
  const clean = url.replace(/[?&]sslmode=[^&]*/g, '').replace(/[?&]supa=[^&]*/g, '');
  const sql = postgres(clean, { ssl: 'require', max: 1, prepare: false, connect_timeout: 20 });
  try {
    await sql.unsafe(PROMO_SCHEMA);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  } finally {
    await sql.end({ timeout: 2 }).catch(() => {});
  }
}

/** La función o las tablas todavía no existen en la base de datos. */
export function missingSchema(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return ['PGRST202', 'PGRST205', '42883', '42P01'].includes(String(error.code ?? '')) || /could not find|does not exist|schema cache/i.test(String(error.message ?? ''));
}

// Cron diario: apaga Connect a los negocios cuyo tiempo gratis terminó y les avisa.
export async function endFreePromos(): Promise<number> {
  const c = db();
  if (!c) return 0;
  const r = (await c.rpc('connect_end_free_promos')) as unknown as { data: { listing_id: string; owner_id: string }[] | null; error: { code?: string; message?: string } | null };
  if (r.error || !r.data?.length) return 0;
  const { data: admins } = await c.from('profiles').select('id').in('role', ['admin', 'sysadmin']);
  await Promise.allSettled(r.data.flatMap(x => [
    notify(x.owner_id, 'Terminó tu año gratis de la tarjeta digital. Escoge un plan para seguir usándola.', '/tarjeta-digital#planes'),
    ...((admins ?? []) as { id: string }[]).map(a => notify(a.id, 'Terminó el año gratis de Connect de un negocio', '/sistema/connect?listing=' + encodeURIComponent(x.listing_id))),
  ]));
  return r.data.length;
}
