// Tablas nuevas de Pichea 3: estadísticas, Pichea TV, noticias/blog, ofertas y anuncios.
// Solo crean cosas nuevas (if not exists). No borran ni cambian datos que ya existen.
// Se activan desde /admin?tab=estadisticas con el botón "Activar", o corriendo scripts/migrate.mjs.

export const SCHEMA_V3 = `
  create table if not exists public.pichea_events (
    id bigserial primary key,
    listing_id text,
    kind text not null,
    q text,
    town text,
    visitor text,
    user_id uuid,
    created_at timestamptz not null default now()
  );
  create index if not exists pichea_events_listing_idx on public.pichea_events (listing_id, created_at desc);
  create index if not exists pichea_events_kind_idx on public.pichea_events (kind, created_at desc);
  alter table public.pichea_events enable row level security;

  create table if not exists public.tv_videos (
    id uuid primary key default gen_random_uuid(),
    url text not null,
    youtube_id text not null,
    title text not null default '',
    description text,
    listing_id text references public.listings(id) on delete set null,
    featured boolean not null default true,
    sort int not null default 0,
    created_at timestamptz not null default now()
  );
  alter table public.tv_videos add column if not exists show text;
  create index if not exists tv_videos_listing_idx on public.tv_videos (listing_id);
  alter table public.tv_videos enable row level security;

  create table if not exists public.posts (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique,
    kind text not null default 'noticia' check (kind in ('noticia','blog')),
    title text not null,
    summary text not null default '',
    body text not null default '',
    topic text,
    image_url text,
    image_credit text,
    source_name text,
    source_url text,
    listing_id text references public.listings(id) on delete set null,
    status text not null default 'pending' check (status in ('pending','approved','rejected')),
    author text,
    published_at timestamptz,
    created_at timestamptz not null default now()
  );
  create index if not exists posts_status_idx on public.posts (status, published_at desc);
  create unique index if not exists posts_source_url_idx on public.posts (source_url) where source_url is not null;
  alter table public.posts enable row level security;

  alter table public.coupons add column if not exists public boolean not null default false;
  alter table public.coupons add column if not exists title text;
  create table if not exists public.coupon_claims (
    id uuid primary key default gen_random_uuid(),
    coupon_id uuid not null references public.coupons(id) on delete cascade,
    listing_id text not null references public.listings(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    code text not null unique,
    redeemed_at timestamptz,
    created_at timestamptz not null default now()
  );
  create index if not exists coupon_claims_user_idx on public.coupon_claims (user_id, created_at desc);
  alter table public.coupon_claims enable row level security;

  create table if not exists public.deals (
    id uuid primary key default gen_random_uuid(),
    listing_id text not null references public.listings(id) on delete cascade,
    owner_id uuid references auth.users(id) on delete set null,
    title text not null,
    description text not null default '',
    terms text not null default '',
    price numeric not null check (price > 0),
    value numeric,
    photo_url text,
    quantity int,
    sold int not null default 0,
    max_per_user int not null default 5,
    ends_at timestamptz not null,
    redeem_until date,
    status text not null default 'pending' check (status in ('pending','approved','rejected','paused')),
    created_at timestamptz not null default now()
  );
  create index if not exists deals_status_idx on public.deals (status, ends_at);
  create index if not exists deals_listing_idx on public.deals (listing_id);
  alter table public.deals enable row level security;

  create table if not exists public.deal_vouchers (
    id uuid primary key default gen_random_uuid(),
    deal_id uuid not null references public.deals(id) on delete cascade,
    listing_id text not null references public.listings(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    code text not null unique,
    qty int not null default 1,
    amount numeric not null,
    payment_id uuid references public.payments(id) on delete set null,
    status text not null default 'pending' check (status in ('pending','paid','redeemed','cancelled')),
    redeemed_at timestamptz,
    created_at timestamptz not null default now()
  );
  create index if not exists deal_vouchers_deal_idx on public.deal_vouchers (deal_id, status);
  create index if not exists deal_vouchers_user_idx on public.deal_vouchers (user_id, created_at desc);
  alter table public.deal_vouchers enable row level security;

  -- Anuncios: formatos, formas de pago (día, vistas, clics, WhatsApp, clientes) y clientes que dejan sus datos.
  alter table if exists public.ad_campaigns add column if not exists format text;
  alter table if exists public.ad_campaigns add column if not exists model text not null default 'day';
  alter table if exists public.ad_campaigns add column if not exists rate numeric;
  alter table if exists public.ad_campaigns add column if not exists cta text not null default 'visit';
  alter table if exists public.ad_campaigns add column if not exists sub text;
  alter table if exists public.ad_campaigns add column if not exists wa_clicks int not null default 0;
  alter table if exists public.ad_campaigns add column if not exists leads int not null default 0;
  create table if not exists public.ad_leads (
    id uuid primary key default gen_random_uuid(),
    campaign_id uuid not null,
    listing_id text not null,
    name text not null,
    phone text not null,
    email text,
    message text,
    created_at timestamptz not null default now()
  );
  create index if not exists ad_leads_campaign_idx on public.ad_leads (campaign_id, created_at desc);
  create index if not exists ad_leads_listing_idx on public.ad_leads (listing_id, created_at desc);
  alter table public.ad_leads enable row level security;
`;

/** Corre el esquema nuevo con la conexión de Postgres del proyecto. Devuelve un error legible o null. */
export async function applySchemaV3(): Promise<string | null> {
  const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || process.env.DATABASE_URL || '';
  if (!url) return 'No hay conexión a la base de datos (POSTGRES_URL).';
  const { default: postgres } = await import('postgres');
  const clean = url.replace(/[?&]sslmode=[^&]*/g, '').replace(/[?&]supa=[^&]*/g, '');
  const sql = postgres(clean, { ssl: 'require', max: 1, prepare: false, connect_timeout: 20 });
  try {
    await sql.unsafe(SCHEMA_V3);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  } finally {
    await sql.end({ timeout: 2 }).catch(() => {});
  }
}
