create table if not exists public.listing_portfolio (
 id uuid primary key default gen_random_uuid(), listing_id text not null references public.listings(id) on delete cascade,
 title text not null check(length(title) between 3 and 80), category text not null check(length(category) between 1 and 40),
 description text not null check(length(description)<=600), photo_url text not null check(length(photo_url)<=1500),
 created_at timestamptz not null default now()
);
create index if not exists listing_portfolio_listing_idx on public.listing_portfolio(listing_id,created_at desc);
alter table public.listing_portfolio enable row level security;
revoke all on public.listing_portfolio from public,anon,authenticated;
grant select,insert,update,delete on public.listing_portfolio to service_role;
