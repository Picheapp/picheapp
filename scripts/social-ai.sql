-- Additive migration. All editorial jobs and leases remain server-only.
create table if not exists public.social_ai_jobs (
 id uuid primary key default gen_random_uuid(),
 source_key text not null unique,
 draft jsonb not null,
 state text not null default 'draft' check(state in ('draft','generating','ready','web_published','publishing','published','needs_review','failed','rejected')),
 web_image text,
 social_image text,
 slug text not null unique,
 ig_container_id text,
 ig_post_id text unique,
 last_error text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 published_at timestamptz
);
create index if not exists social_ai_jobs_state_idx on public.social_ai_jobs(state,created_at desc);
alter table public.social_ai_jobs enable row level security;
revoke all on public.social_ai_jobs from public, anon, authenticated;
grant all on public.social_ai_jobs to service_role;
create table if not exists public.social_ai_control (
 id integer primary key check (id=1),
 lease_until timestamptz not null default '2000-01-01',
 lease_owner uuid,
 day text,
 scans integer not null default 0
);
insert into public.social_ai_control(id) values (1) on conflict do nothing;
alter table public.social_ai_control enable row level security;
revoke all on public.social_ai_control from public, anon, authenticated;
grant all on public.social_ai_control to service_role;

-- Separate lease keeps the full scheduled pipeline single-flight.
alter table public.social_ai_control add column if not exists tick_lease_until timestamptz not null default '2000-01-01';
alter table public.social_ai_control add column if not exists tick_lease_owner uuid;
