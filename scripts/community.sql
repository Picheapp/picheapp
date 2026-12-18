-- Pichea: módulos comunitarios y lista de espera. Solo acceso desde el servidor.
-- No modifica los registros existentes; repetir esta migración es seguro.
create table if not exists public.community_questions (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.listings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  question text not null check (char_length(question) between 10 and 500),
  answer text check (char_length(answer) between 1 and 1000),
  state text not null default 'pending' check (state in ('pending','published','hidden')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  check (state <> 'published' or answer is not null)
);
create index if not exists community_questions_listing_idx on public.community_questions (listing_id, state, created_at desc);
create index if not exists community_questions_user_idx on public.community_questions (user_id, created_at desc);
create table if not exists public.review_helpful (
  review_id uuid not null references public.reviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);
create table if not exists public.place_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);
create table if not exists public.place_collection_items (
  collection_id uuid not null references public.place_collections(id) on delete cascade,
  listing_id text not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (collection_id, listing_id)
);
create table if not exists public.place_visits (
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_id text not null references public.listings(id) on delete cascade,
  visit_date date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id, visit_date)
);
create table if not exists public.waitlist_settings (
  listing_id text primary key references public.listings(id) on delete cascade,
  enabled boolean not null default false
);
create table if not exists public.waitlist_entries (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.listings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  guests integer not null check (guests between 1 and 20),
  display_name text not null check (char_length(display_name) between 1 and 80),
  state text not null default 'waiting' check (state in ('waiting','ready','seated','cancelled')),
  created_at timestamptz not null default now()
);
create unique index if not exists waitlist_active_user_idx on public.waitlist_entries (listing_id, user_id) where state in ('waiting','ready');
create index if not exists waitlist_listing_idx on public.waitlist_entries (listing_id,state,created_at);
create index if not exists waitlist_user_idx on public.waitlist_entries (user_id,state,created_at);
-- Las acciones del servidor validan sesión, negocio y propiedad antes de usar service_role.
alter table public.community_questions enable row level security;
alter table public.review_helpful enable row level security;
alter table public.place_collections enable row level security;
alter table public.place_collection_items enable row level security;
alter table public.place_visits enable row level security;
alter table public.waitlist_settings enable row level security;
alter table public.waitlist_entries enable row level security;
revoke all on public.community_questions, public.review_helpful, public.place_collections,
  public.place_collection_items, public.place_visits, public.waitlist_settings, public.waitlist_entries
  from public, anon, authenticated;
grant select, insert, update, delete on public.community_questions, public.review_helpful, public.place_collections,
  public.place_collection_items, public.place_visits, public.waitlist_settings, public.waitlist_entries to service_role;
create table if not exists public.community_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  alias text not null check (char_length(alias) between 2 and 60),
  bio text not null default '' check (char_length(bio) <= 300),
  enabled boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.community_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.community_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, profile_id)
);
create index if not exists community_follows_profile_idx on public.community_follows(profile_id);
alter table public.community_profiles enable row level security;
alter table public.community_follows enable row level security;
revoke all on public.community_profiles, public.community_follows from public, anon, authenticated;
grant select, insert, update, delete on public.community_profiles, public.community_follows to service_role;
create table if not exists public.review_media (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null unique references public.reviews(id) on delete cascade,
  object_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','video/mp4')),
  state text not null default 'pending' check (state in ('pending','approved','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists review_media_state_idx on public.review_media(state,created_at desc);
alter table public.review_media enable row level security;
revoke all on public.review_media from public, anon, authenticated;
grant select, insert, update, delete on public.review_media to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('pichea-review-media','pichea-review-media',false,3145728,array['image/jpeg','image/png','image/webp','video/mp4']::text[])
on conflict (id) do nothing;
-- El cliente no puede autodeclarar el check-in de una reserva nueva.
do $$
begin
  if exists (select 1 from pg_policies where schemaname='public' and tablename='bookings' and policyname='bookings_insert_own') then
    alter policy bookings_insert_own on public.bookings with check (user_id = auth.uid() and status = 'pending' and checked_in = false);
  end if;
end $$;
-- Una consulta agregada por ficha evita una solicitud a la base por reseña.
create or replace view public.review_helpful_counts with (security_invoker = true) as
select review_id, count(*)::bigint as votes from public.review_helpful group by review_id;
revoke all on public.review_helpful_counts from public, anon, authenticated;
grant select on public.review_helpful_counts to service_role;
