// Crea/actualiza las tablas de Pichea en Supabase durante el build de Vercel.
// Si no hay base de datos conectada, no hace nada (la app usa datos de ejemplo).
import postgres from 'postgres';
import { readFileSync } from 'node:fs';

const url =
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.POSTGRES_URL ||
  process.env.DATABASE_URL ||
  '';

if (!url) {
  console.log('[migrate] No hay base de datos conectada. Se usan datos de ejemplo.');
  process.exit(0);
}

const clean = url.replace(/[?&]sslmode=[^&]*/g, '').replace(/[?&]supa=[^&]*/g, '');
const sql = postgres(clean, { ssl: 'require', max: 1, prepare: false, connect_timeout: 20 });

const seed = [
  ['greenville-restaurant', 'Greenville Restaurant', 'Restaurante', 'restaurantes', 'Puerto Rico', 'Puerto Rico', 'Restaurante destacado en Pichea. Escribe directo para reservar mesa o pedir el menú.', '#E4F2E7', true, false],
  ['vs-car-rental-unico', 'VS Car Rental by UNICO', 'Alquiler de autos', 'alquileres', 'Puerto Rico', 'Puerto Rico', 'Disfruta tu viaje a tu ritmo. Alquiler de Jeeps y autos para recorrer la isla.', '#E3EEF8', true, true],
  ['ginas-johnnys-boats', 'Gina’s Johnny’s Boats', 'Alquiler de botes', 'botes', 'La Parguera', 'Carretera 304, La Parguera, Lajas', 'Salidas en bote por La Parguera. Reserva tu fecha y escribe para grupos.', '#E0F4FA', true, true],
  ['charters', 'Charters', 'Alquiler de botes', 'botes', 'Puerto Rico', '1022 Cond. Barranquitas', 'Charters privados para grupos y celebraciones.', '#DCE7F1', false, true],
  ['dave-and-busters-san-juan', 'Dave & Buster’s San Juan', 'Familia', 'familia', 'San Juan', '525 Ave. F.D. Roosevelt, San Juan', 'Juegos, comida y entretenimiento para toda la familia.', '#F1E8FD', true, false],
  ['albergue-olimpico', 'Albergue Olímpico Germán Rieckehoff', 'Familia', 'familia', 'Salinas', 'PR-712 Km. 0.3, Salinas', 'Pasión, disciplina, persistencia. Actividades y facilidades deportivas para la familia.', '#FFF4D6', false, false],
  ['fiesta-nights-party-bus', 'Fiesta Nights Party Bus', 'Party Bus', 'eventos', 'Puerto Rico', 'Puerto Rico', 'Party bus para cumpleaños, despedidas de soltera, quinceañeros y fiestas teen.', '#F1E8FD', true, true],
  ['borinquen-home-improvements', 'Borinquen Home Improvements', 'Contratista', 'contratistas', 'Puerto Rico', 'Puerto Rico', 'Mejoras y remodelaciones para el hogar.', '#FDE8D8', true, false],
  ['ac-electric-inc', 'AC Electric, Inc.', 'Electricista', 'electricista', 'Puerto Rico', 'Puerto Rico', 'Servicios eléctricos residenciales y comerciales.', '#FFF4D6', false, false],
  ['unico-auto', 'ÚNICO AUTO', 'Autos', 'dealers', 'Puerto Rico', 'Puerto Rico', 'Venta de autos. Del mismo grupo que VS Car Rental by UNICO.', '#E4F2E7', true, false],
];

async function policy(table, name, ddl) {
  const [row] = await sql`select 1 as ok from pg_policies where schemaname = ${table.split('.')[0]} and tablename = ${table.split('.')[1]} and policyname = ${name}`;
  if (!row) await sql.unsafe(ddl);
}

try {
  await sql.unsafe(`
    create table if not exists public.listings (
      id text primary key,
      owner_id uuid references auth.users(id) on delete set null,
      name text not null,
      type text not null,
      category text not null,
      town text not null default '',
      address text not null default '',
      about text not null default '',
      phone text,
      whatsapp text,
      photo_url text,
      bg text not null default '#E3EEF8',
      featured boolean not null default false,
      bookable boolean not null default false,
      verified boolean not null default false,
      status text not null default 'pending' check (status in ('pending','approved','rejected')),
      created_at timestamptz not null default now()
    );
    alter table public.listings add column if not exists claimed boolean not null default false;
    alter table public.listings add column if not exists photo_credit text;
    create index if not exists listings_category_idx on public.listings (category);
    create index if not exists listings_owner_idx on public.listings (owner_id);

    create table if not exists public.bookings (
      id uuid primary key default gen_random_uuid(),
      listing_id text not null references public.listings(id) on delete cascade,
      user_id uuid not null references auth.users(id) on delete cascade,
      user_email text,
      date date not null,
      guests int not null default 1,
      note text,
      status text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
      created_at timestamptz not null default now()
    );
    create index if not exists bookings_listing_idx on public.bookings (listing_id);
    create index if not exists bookings_user_idx on public.bookings (user_id);

    alter table public.listings enable row level security;
    alter table public.bookings enable row level security;

    grant select on public.listings to anon, authenticated;
    grant insert, delete on public.listings to authenticated;
    grant select, insert on public.bookings to authenticated;
  `);

  await policy('public.listings', 'listings_read', `create policy listings_read on public.listings for select using (status = 'approved' or owner_id = auth.uid())`);
  await policy('public.listings', 'listings_insert_own', `create policy listings_insert_own on public.listings for insert to authenticated with check (owner_id = auth.uid() and status = 'pending' and verified = false and featured = false)`);
  await policy('public.listings', 'listings_delete_own', `create policy listings_delete_own on public.listings for delete to authenticated using (owner_id = auth.uid())`);
  await policy('public.bookings', 'bookings_read', `create policy bookings_read on public.bookings for select to authenticated using (user_id = auth.uid() or exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()))`);
  await policy('public.bookings', 'bookings_insert_own', `create policy bookings_insert_own on public.bookings for insert to authenticated with check (user_id = auth.uid() and status = 'pending')`);

  // Fotos de negocios
  await sql`insert into storage.buckets (id, name, public) values ('listing-photos', 'listing-photos', true) on conflict (id) do nothing`;
  await policy('storage.objects', 'listing_photos_read', `create policy listing_photos_read on storage.objects for select using (bucket_id = 'listing-photos')`);
  await policy('storage.objects', 'listing_photos_upload', `create policy listing_photos_upload on storage.objects for insert to authenticated with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text)`);

  for (const [id, name, type, category, town, address, about, bg, featured, bookable] of seed) {
    await sql`
      insert into public.listings (id, name, type, category, town, address, about, bg, featured, bookable, verified, status)
      values (${id}, ${name}, ${type}, ${category}, ${town}, ${address}, ${about}, ${bg}, ${featured}, ${bookable}, true, 'approved')
      on conflict (id) do nothing`;
    await sql`update public.listings set claimed = true where id = ${id}`;
  }

  await sql`update public.listings set phone = '7873663551' where id = 'fiesta-nights-party-bus' and phone is null`;

  // ---------- Pichea 2.1: dashboards, marketplace, reseñas, chat, eventos, pagos ----------
  // Todas estas tablas se leen/escriben desde el servidor (service role) después de verificar permisos.
  await sql.unsafe(`
    alter table public.listings add column if not exists hours text;
    alter table public.listings add column if not exists website text;
    alter table public.listings add column if not exists video_url text;
    alter table public.listings add column if not exists plan text not null default 'free';
    alter table public.listings add column if not exists plan_until timestamptz;
    alter table public.listings add column if not exists views int not null default 0;
    alter table public.listings add column if not exists clicks int not null default 0;
    alter table public.listings add column if not exists price_from numeric;
    alter table public.bookings add column if not exists amount numeric;
    alter table public.bookings add column if not exists paid boolean not null default false;

    create table if not exists public.profiles (
      id uuid primary key references auth.users(id) on delete cascade,
      email text,
      full_name text,
      phone text,
      role text not null default 'user' check (role in ('user','business','seller','admin','sysadmin')),
      points int not null default 0,
      banned boolean not null default false,
      created_at timestamptz not null default now()
    );

    create table if not exists public.reviews (
      id uuid primary key default gen_random_uuid(),
      listing_id text not null references public.listings(id) on delete cascade,
      user_id uuid not null references auth.users(id) on delete cascade,
      user_name text,
      rating int not null check (rating between 1 and 5),
      body text not null default '',
      reply text,
      status text not null default 'approved' check (status in ('approved','reported','hidden')),
      created_at timestamptz not null default now(),
      unique (listing_id, user_id)
    );
    create index if not exists reviews_listing_idx on public.reviews (listing_id);

    create table if not exists public.favorites (
      user_id uuid not null references auth.users(id) on delete cascade,
      listing_id text not null references public.listings(id) on delete cascade,
      created_at timestamptz not null default now(),
      primary key (user_id, listing_id)
    );

    create table if not exists public.conversations (
      id uuid primary key default gen_random_uuid(),
      kind text not null default 'listing',
      ref text,
      subject text not null default '',
      customer_id uuid not null references auth.users(id) on delete cascade,
      owner_id uuid not null references auth.users(id) on delete cascade,
      last_at timestamptz not null default now(),
      created_at timestamptz not null default now(),
      unique (kind, ref, customer_id)
    );
    create table if not exists public.messages (
      id uuid primary key default gen_random_uuid(),
      conversation_id uuid not null references public.conversations(id) on delete cascade,
      sender_id uuid not null references auth.users(id) on delete cascade,
      body text not null,
      read boolean not null default false,
      created_at timestamptz not null default now()
    );
    create index if not exists messages_conv_idx on public.messages (conversation_id, created_at);

    create table if not exists public.claims (
      id uuid primary key default gen_random_uuid(),
      listing_id text not null references public.listings(id) on delete cascade,
      user_id uuid not null references auth.users(id) on delete cascade,
      email text, name text, phone text, proof text,
      status text not null default 'pending' check (status in ('pending','approved','rejected')),
      created_at timestamptz not null default now()
    );

    create table if not exists public.classifieds (
      id uuid primary key default gen_random_uuid(),
      owner_id uuid not null references auth.users(id) on delete cascade,
      title text not null,
      category text not null,
      price numeric,
      town text not null default '',
      description text not null default '',
      photo_url text,
      contact_phone text,
      status text not null default 'pending' check (status in ('pending','approved','sold','rejected')),
      boosted boolean not null default false,
      views int not null default 0,
      created_at timestamptz not null default now()
    );

    create table if not exists public.tasks (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references auth.users(id) on delete cascade,
      title text not null,
      category text not null,
      town text not null default '',
      budget numeric,
      description text not null default '',
      when_date date,
      status text not null default 'open' check (status in ('open','assigned','done','cancelled')),
      created_at timestamptz not null default now()
    );
    create table if not exists public.quotes (
      id uuid primary key default gen_random_uuid(),
      task_id uuid not null references public.tasks(id) on delete cascade,
      pro_id uuid not null references auth.users(id) on delete cascade,
      pro_name text,
      amount numeric not null,
      message text not null default '',
      status text not null default 'pending' check (status in ('pending','accepted','rejected')),
      created_at timestamptz not null default now(),
      unique (task_id, pro_id)
    );

    create table if not exists public.events (
      id uuid primary key default gen_random_uuid(),
      owner_id uuid not null references auth.users(id) on delete cascade,
      listing_id text references public.listings(id) on delete set null,
      title text not null,
      venue text not null default '',
      town text not null default '',
      starts_at timestamptz not null,
      price numeric not null default 0,
      capacity int,
      photo_url text,
      description text not null default '',
      status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
      created_at timestamptz not null default now()
    );
    create table if not exists public.tickets (
      id uuid primary key default gen_random_uuid(),
      event_id uuid not null references public.events(id) on delete cascade,
      user_id uuid not null references auth.users(id) on delete cascade,
      qty int not null default 1,
      amount numeric not null default 0,
      code text not null unique,
      status text not null default 'reserved' check (status in ('reserved','paid','used','cancelled')),
      created_at timestamptz not null default now()
    );

    create table if not exists public.payments (
      id uuid primary key default gen_random_uuid(),
      user_id uuid references auth.users(id) on delete set null,
      kind text not null,
      ref text,
      amount numeric not null,
      currency text not null default 'usd',
      provider text not null default 'stripe',
      provider_ref text,
      status text not null default 'pending' check (status in ('pending','paid','failed','refunded')),
      created_at timestamptz not null default now()
    );

    create table if not exists public.notifications (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references auth.users(id) on delete cascade,
      text text not null,
      href text,
      read boolean not null default false,
      created_at timestamptz not null default now()
    );
    create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

    create table if not exists public.audit_log (
      id bigserial primary key,
      actor text,
      action text not null,
      target text,
      created_at timestamptz not null default now()
    );

    create table if not exists public.settings (
      key text primary key,
      value text not null
    );

    alter table public.profiles enable row level security;
    alter table public.reviews enable row level security;
    alter table public.favorites enable row level security;
    alter table public.conversations enable row level security;
    alter table public.messages enable row level security;
    alter table public.claims enable row level security;
    alter table public.classifieds enable row level security;
    alter table public.tasks enable row level security;
    alter table public.quotes enable row level security;
    alter table public.events enable row level security;
    alter table public.tickets enable row level security;
    alter table public.payments enable row level security;
    alter table public.notifications enable row level security;
    alter table public.audit_log enable row level security;
    alter table public.settings enable row level security;

    create or replace function public.pichea_hit(p_id text, p_kind text) returns void
    language sql security definer set search_path = public as $$
      update public.listings
         set views = views + case when p_kind = 'view' then 1 else 0 end,
             clicks = clicks + case when p_kind = 'click' then 1 else 0 end
       where id = p_id and status = 'approved';
    $$;
    revoke all on function public.pichea_hit(text, text) from public;
    grant execute on function public.pichea_hit(text, text) to anon, authenticated, service_role;
  `);
  console.log('[migrate] Tablas de Pichea 2.1 listas.');

  // ---------- Pichea 2.2: reservas por hora/rango, cupones, galería, ubicación, calificación por criterios ----------
  await sql.unsafe(`
    alter table public.listings add column if not exists gallery text[] not null default '{}';
    alter table public.listings add column if not exists lat double precision;
    alter table public.listings add column if not exists lng double precision;
    alter table public.listings add column if not exists booking_mode text not null default 'day';
    alter table public.listings add column if not exists slot_minutes int not null default 60;
    alter table public.listings add column if not exists open_hour int not null default 9;
    alter table public.listings add column if not exists close_hour int not null default 18;
    alter table public.listings add column if not exists price_day numeric;
    alter table public.listings add column if not exists price_weekend numeric;
    alter table public.bookings add column if not exists time text;
    alter table public.bookings add column if not exists end_date date;
    alter table public.bookings add column if not exists nights int;
    alter table public.bookings add column if not exists code text;
    alter table public.bookings add column if not exists coupon text;
    alter table public.bookings add column if not exists discount numeric;
    alter table public.bookings add column if not exists checked_in boolean not null default false;
    create unique index if not exists bookings_code_idx on public.bookings (code) where code is not null;
    alter table public.reviews add column if not exists r_service int;
    alter table public.reviews add column if not exists r_quality int;
    alter table public.reviews add column if not exists r_price int;

    create table if not exists public.coupons (
      id uuid primary key default gen_random_uuid(),
      listing_id text not null references public.listings(id) on delete cascade,
      owner_id uuid not null references auth.users(id) on delete cascade,
      code text not null,
      percent int not null check (percent between 1 and 90),
      max_uses int,
      uses int not null default 0,
      expires date,
      active boolean not null default true,
      created_at timestamptz not null default now(),
      unique (listing_id, code)
    );
    alter table public.coupons enable row level security;
  `);
  console.log('[migrate] Pichea 2.2 lista.');

  // ---------- Pichea 2.3: reportes, búsquedas guardadas, extras de reserva, iCal entrante ----------
  await sql.unsafe(`
    alter table public.listings add column if not exists extras jsonb not null default '[]';
    alter table public.listings add column if not exists ical_import text;
    alter table public.bookings add column if not exists extras jsonb;
    create table if not exists public.reports (
      id uuid primary key default gen_random_uuid(),
      kind text not null default 'listing',
      ref text not null,
      user_id uuid references auth.users(id) on delete set null,
      reason text not null,
      details text,
      status text not null default 'open' check (status in ('open','resolved','dismissed')),
      created_at timestamptz not null default now()
    );
    create table if not exists public.saved_searches (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references auth.users(id) on delete cascade,
      query text not null,
      created_at timestamptz not null default now(),
      unique (user_id, query)
    );
    alter table public.reports enable row level security;
    alter table public.saved_searches enable row level security;
    alter table public.listings add column if not exists week_hours jsonb;
  `);
  console.log('[migrate] Pichea 2.3 lista.');

  // Importer de negocios (admin): trabajos, candidatos pendientes y tope gratis de Google.
  await sql.unsafe(`
    create extension if not exists pgcrypto;
    alter table public.listings add column if not exists google_place_id text;
    create table if not exists public.import_jobs (
      id uuid primary key default gen_random_uuid(),
      created_by uuid,
      pueblo text,
      categoria text not null,
      fuentes text[] not null default '{}',
      usar_ia boolean not null default false,
      estado text not null default 'buscando',
      encontrados integer not null default 0,
      procesados integer not null default 0,
      error text,
      created_at timestamptz not null default now()
    );
    create table if not exists public.import_candidates (
      id uuid primary key default gen_random_uuid(),
      job_id uuid references public.import_jobs(id) on delete set null,
      estado text not null default 'pendiente',
      slug text not null,
      nombre text not null,
      categoria text,
      pueblo text,
      telefono text,
      sitio_web text,
      google_place_id text,
      datos jsonb not null,
      ia jsonb,
      solo_google text[] not null default '{}',
      duplicado_de text,
      listing_id text,
      revisado_por uuid,
      revisado_at timestamptz,
      created_at timestamptz not null default now()
    );
    create index if not exists import_candidates_estado_idx on public.import_candidates (estado, created_at desc);
    create table if not exists public.api_usage (
      mes text not null,
      sku text not null,
      usados integer not null default 0,
      primary key (mes, sku)
    );
    alter table public.import_jobs enable row level security;
    alter table public.import_candidates enable row level security;
    alter table public.api_usage enable row level security;
    create or replace function public.usar_cuota(p_sku text, p_limite integer)
    returns boolean language plpgsql security definer set search_path = public as $fn$
    declare
      v_mes text := to_char(now() at time zone 'America/Los_Angeles', 'YYYY-MM');
      v_ok boolean;
    begin
      insert into api_usage (mes, sku, usados) values (v_mes, p_sku, 0) on conflict do nothing;
      update api_usage set usados = usados + 1 where mes = v_mes and sku = p_sku and usados < p_limite returning true into v_ok;
      return coalesce(v_ok, false);
    end;
    $fn$;
    revoke all on function public.usar_cuota(text, integer) from public, anon, authenticated;
  `);
  console.log('[migrate] Importer listo.');
  // ---------- Pichea 2.4: reservas solo en horario, amenidades ----------
  await sql.unsafe(`
    alter table public.listings add column if not exists limit_to_hours boolean not null default false;
    alter table public.listings add column if not exists features text[] not null default '{}';
  `);
  console.log('[migrate] Pichea 2.4 lista.');

  // ---------- Pichea 2.5: tipos de boleto, eventos recurrentes, recursos, tienda, equipo, anuncios ----------
  await sql.unsafe(`
    alter table public.events add column if not exists series_id uuid;
    create table if not exists public.ticket_types (
      id uuid primary key default gen_random_uuid(),
      event_id uuid not null references public.events(id) on delete cascade,
      name text not null,
      price numeric not null default 0,
      capacity int,
      sort int not null default 0
    );
    create index if not exists ticket_types_event_idx on public.ticket_types (event_id);
    alter table public.tickets add column if not exists ticket_type_id uuid references public.ticket_types(id) on delete set null;
    alter table public.tickets add column if not exists type_name text;

    create table if not exists public.resources (
      id uuid primary key default gen_random_uuid(),
      listing_id text not null references public.listings(id) on delete cascade,
      name text not null,
      kind text not null default 'persona',
      active boolean not null default true,
      sort int not null default 0,
      created_at timestamptz not null default now()
    );
    create index if not exists resources_listing_idx on public.resources (listing_id);
    alter table public.bookings add column if not exists resource_id uuid references public.resources(id) on delete set null;
    alter table public.bookings add column if not exists resource_name text;

    create table if not exists public.products (
      id uuid primary key default gen_random_uuid(),
      listing_id text not null references public.listings(id) on delete cascade,
      name text not null,
      price numeric not null,
      stock int,
      photo_url text,
      description text not null default '',
      active boolean not null default true,
      created_at timestamptz not null default now()
    );
    create index if not exists products_listing_idx on public.products (listing_id);
    create table if not exists public.orders (
      id uuid primary key default gen_random_uuid(),
      code text not null unique,
      listing_id text not null references public.listings(id) on delete cascade,
      buyer_id uuid references auth.users(id) on delete set null,
      buyer_email text,
      buyer_name text,
      buyer_phone text,
      items jsonb not null,
      total numeric not null,
      delivery text not null default 'pickup',
      address text,
      note text,
      status text not null default 'pending' check (status in ('pending','confirmed','ready','delivered','cancelled')),
      paid boolean not null default false,
      created_at timestamptz not null default now()
    );
    create index if not exists orders_listing_idx on public.orders (listing_id, created_at desc);

    create table if not exists public.listing_team (
      listing_id text not null references public.listings(id) on delete cascade,
      email text not null,
      user_id uuid references auth.users(id) on delete cascade,
      added_by uuid,
      created_at timestamptz not null default now(),
      primary key (listing_id, email)
    );

    create table if not exists public.ad_campaigns (
      id uuid primary key default gen_random_uuid(),
      listing_id text not null references public.listings(id) on delete cascade,
      owner_id uuid not null references auth.users(id) on delete cascade,
      placement text not null default 'home' check (placement in ('home','search')),
      headline text not null,
      image_url text,
      keywords text,
      days int not null default 7,
      budget numeric not null default 0,
      starts date,
      ends date,
      status text not null default 'pending' check (status in ('pending','active','rejected','ended')),
      views int not null default 0,
      clicks int not null default 0,
      created_at timestamptz not null default now()
    );

    alter table public.ticket_types enable row level security;
    alter table public.resources enable row level security;
    alter table public.products enable row level security;
    alter table public.orders enable row level security;
    alter table public.listing_team enable row level security;
    alter table public.ad_campaigns enable row level security;
  `);
  console.log('[migrate] Pichea 2.5 lista.');

  // ---------- Pichea AI: resumen de reseñas ----------
  await sql.unsafe(`
    alter table public.listings add column if not exists ai_summary text;
    alter table public.listings add column if not exists ai_summary_n int not null default 0;
  `);
  console.log('[migrate] Pichea AI lista.');

  // ---------- Pichea 2.6: servicios, videos/reels, historias, Google, facturas ----------
  await sql.unsafe(`
    alter table public.listings add column if not exists services jsonb not null default '[]'::jsonb;
    alter table public.listings add column if not exists videos text[] not null default '{}';
    alter table public.listings add column if not exists google_url text;
    alter table public.listings add column if not exists instagram text;
    alter table public.listings add column if not exists facebook text;
    alter table public.listings add column if not exists tiktok text;
    create table if not exists public.stories (
      id uuid primary key default gen_random_uuid(),
      listing_id text not null references public.listings(id) on delete cascade,
      url text not null,
      kind text not null default 'image',
      caption text,
      expires_at timestamptz not null default now() + interval '24 hours',
      created_at timestamptz not null default now()
    );
    create index if not exists stories_listing_idx on public.stories (listing_id, expires_at desc);
    create table if not exists public.invoices (
      id uuid primary key default gen_random_uuid(),
      code text not null unique,
      number int not null,
      listing_id text not null references public.listings(id) on delete cascade,
      created_by uuid,
      client_name text not null,
      client_email text,
      client_phone text,
      items jsonb not null,
      tax_pct numeric not null default 0,
      subtotal numeric not null,
      tax numeric not null default 0,
      total numeric not null,
      notes text,
      due date,
      status text not null default 'sent' check (status in ('draft','sent','paid','void')),
      paid_at timestamptz,
      created_at timestamptz not null default now()
    );
    create index if not exists invoices_listing_idx on public.invoices (listing_id, created_at desc);
    alter table public.stories enable row level security;
    alter table public.invoices enable row level security;
  `);
  console.log('[migrate] Pichea 2.6 lista.');

  // Cumplimiento de pagos idempotente: estado y efectos ocurren en una transacción.
  await sql.unsafe(`
    alter table public.listings add column if not exists booking_rules jsonb;
    create or replace function public.check_booking_conflict() returns trigger language plpgsql set search_path=public as $$
    declare mode_name text;
    begin
      if new.status <> 'confirmed' then return new; end if;
      select booking_mode into mode_name from public.listings where id=new.listing_id for update;
      if mode_name='range' and exists (
        select 1 from public.bookings b where b.listing_id=new.listing_id and b.id<>new.id and b.status='confirmed'
        and b.date < coalesce(new.end_date,new.date+1) and coalesce(b.end_date,b.date+1)>new.date
      ) then raise exception 'Fechas ocupadas'; end if;
      if mode_name='slot' and exists (
        select 1 from public.bookings b where b.listing_id=new.listing_id and b.id<>new.id and b.status='confirmed'
        and b.date=new.date and b.time=new.time and b.resource_id is not distinct from new.resource_id
      ) then raise exception 'Cita ocupada'; end if;
      return new;
    end; $$;
    drop trigger if exists booking_conflict on public.bookings;
    create trigger booking_conflict before insert or update of status on public.bookings for each row execute function public.check_booking_conflict();
    create table if not exists public.alert_preferences (
      user_id uuid primary key references auth.users(id) on delete cascade,
      email text, sms text, updated_at timestamptz not null default now()
    );
    create table if not exists public.alert_queue (
      id uuid primary key default gen_random_uuid(),
      notification_id uuid references public.notifications(id) on delete cascade,
      channel text not null, state text not null default 'pending', created_at timestamptz default now(),
      unique(notification_id,channel)
    );
    alter table public.alert_preferences enable row level security;
    alter table public.alert_queue enable row level security;
    create or replace function public.queue_alerts() returns trigger language plpgsql security definer set search_path=public as $$
    begin
      insert into public.alert_queue(notification_id,channel)
      select new.id, channel from public.alert_preferences p cross join (values ('email'),('sms')) channels(channel)
      where p.user_id=new.user_id and ((channel='email' and p.email is not null) or (channel='sms' and p.sms is not null));
      return new;
    end; $$;
    drop trigger if exists queue_alerts on public.notifications;
    create trigger queue_alerts after insert on public.notifications for each row execute function public.queue_alerts();
    alter table public.events add column if not exists ticket_url text;
    create unique index if not exists booking_payment_active on public.payments(ref)
      where kind='booking' and status in ('pending','paid');
    create or replace function public.pichea_apply_payment(p_payment_id uuid, p_provider_ref text default null)
    returns boolean
    language plpgsql
    security definer
    set search_path = public
    as $fn$
    declare
      v_payment public.payments%rowtype;
      v_ad public.ad_campaigns%rowtype;
      v_end date;
    begin
      update public.payments
         set status = 'paid', provider_ref = coalesce(p_provider_ref, provider_ref)
       where id = p_payment_id and status = 'pending'
       returning * into v_payment;

      if not found then
        return false;
      end if;

      if v_payment.kind like 'plan:%' then
        update public.listings
           set plan = substring(v_payment.kind from 6),
               plan_until = now() + interval '30 days',
               featured = true
         where id = v_payment.ref;
        update public.profiles set role = 'business' where id = v_payment.user_id and role = 'user';
      elsif v_payment.kind = 'booking' then
        update public.bookings set paid = true where id::text = v_payment.ref and user_id = v_payment.user_id;
        if not found then raise exception 'Reserva de pago desconocida'; end if;
      elsif v_payment.kind = 'ticket' then
        update public.tickets set status = 'paid' where id = v_payment.ref and status = 'reserved';
      elsif v_payment.kind = 'boost' then
        update public.classifieds set boosted = true where id = v_payment.ref;
      elsif v_payment.kind = 'ad' then
        update public.ad_campaigns
           set status = 'active', starts = current_date,
               ends = current_date + greatest(days, 1)
         where id = v_payment.ref
         returning * into v_ad;
        if found then
          v_end := v_ad.ends;
          insert into public.notifications (user_id, text, href)
          values (v_ad.owner_id, format('Tu anuncio "%s" está activo hasta %s', v_ad.headline, v_end), '/panel/anuncios');
        end if;
      elsif v_payment.kind = 'order' then
        update public.orders set paid = true where id = v_payment.ref;
      end if;

      if v_payment.user_id is not null then
        update public.profiles
           set points = points + round(v_payment.amount)::integer
         where id = v_payment.user_id;
        insert into public.notifications (user_id, text, href)
        values (v_payment.user_id, format('Pago recibido: $%s', v_payment.amount), '/perfil?tab=pagos');
      end if;

      return true;
    end;
    $fn$;
    revoke all on function public.pichea_apply_payment(uuid, text) from public, anon, authenticated;
    grant execute on function public.pichea_apply_payment(uuid, text) to service_role;
  `);
  console.log('[migrate] Cumplimiento de Stripe idempotente listo.');

  // Negocios reales de información pública (no reclamados)
  const BGS = ['#E4F2E7', '#E3EEF8', '#E0F4FA', '#F1E8FD', '#FFF4D6', '#FDE8D8', '#FCE7F3'];
  const real = JSON.parse(readFileSync(new URL('../lib/real-listings.json', import.meta.url), 'utf8'));
  const fp = (f) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=900`;
  const pg = (f) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f)}`;
  for (const [i, r] of real.entries()) {
    await sql`
      insert into public.listings (id, name, type, category, town, address, about, bg, featured, bookable, verified, claimed, status, photo_url, photo_credit)
      values (${r.id}, ${r.name}, ${r.type}, ${r.category}, ${r.town}, ${r.address}, ${r.about}, ${BGS[i % BGS.length]},
              ${Boolean(r.photo) && i % 3 === 0}, false, false, false, 'approved',
              ${r.photo ? fp(r.photo) : null}, ${r.photo ? pg(r.photo) : null})
      on conflict (id) do nothing`;
  }
  console.log(`[migrate] ${real.length} negocios públicos cargados.`);

  console.log('[migrate] Base de datos lista.');
  await sql.end();
} catch (err) {
  console.error('[migrate] Error:', err);
  await sql.end({ timeout: 1 }).catch(() => {});
  process.exit(1);
}

