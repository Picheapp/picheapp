// Tablas nuevas de Pichea 3: estadísticas, Pichea TV y noticias/blog.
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
