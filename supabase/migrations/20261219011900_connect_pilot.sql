-- PICHEA Connect pilot. Additive only; apply after review to a database containing the listing schema.
-- Access is through dedicated server handlers, not direct client table access.
create table public.connect_accounts (
  listing_id text primary key references public.listings(id) on delete cascade,
  activated_owner_id uuid not null,
  public_slug text not null unique check (length(public_slug) <= 60 and public_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and public_slug <> 'c'),
  max_active_cards integer not null check (max_active_cards between 1 and 1000),
  enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.connect_cards (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.connect_accounts(listing_id) on delete cascade,
  slug text not null check (length(slug) <= 60 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(btrim(name)) between 1 and 100),
  job_title text check (length(job_title) <= 100),
  department text check (length(department) <= 100),
  work_email text check (length(work_email) <= 254),
  work_phone text check (work_phone ~ '^\+[1-9][0-9]{7,14}$'),
  work_whatsapp text check (work_whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  photo_url text check (length(photo_url) <= 1024),
  quick_links jsonb not null default '[]'::jsonb check (jsonb_typeof(quick_links) = 'array' and jsonb_array_length(quick_links) <= 8),
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (listing_id, slug)
);
create index connect_cards_active_per_listing on public.connect_cards (listing_id) where is_public;

alter table public.connect_accounts enable row level security;
alter table public.connect_cards enable row level security;
revoke all on public.connect_accounts, public.connect_cards from public, anon, authenticated;
grant select, insert, update, delete on public.connect_accounts, public.connect_cards to service_role;

-- Caller uses a verified server session actor ID. Ownership is rechecked under the listing lock.
create function public.connect_set_visibility(p_listing_id text, p_card_id uuid, p_actor uuid, p_publish boolean)
returns boolean language plpgsql set search_path = pg_catalog, public as $$
declare entitlement public.connect_accounts%rowtype; current_owner uuid; listing_status text; already_visible boolean;
begin
  if p_actor is null or p_publish is null then return false; end if;
  select owner_id, status into current_owner, listing_status
  from public.listings where id = p_listing_id for share;
  if current_owner is null or current_owner is distinct from p_actor then return false; end if;

  select * into entitlement from public.connect_accounts where listing_id = p_listing_id for update;
  if not found or entitlement.activated_owner_id is distinct from current_owner then return false; end if;

  select is_public into already_visible from public.connect_cards
    where id = p_card_id and listing_id = p_listing_id for update;
  if not found then return false; end if;
  if p_publish then
    if not entitlement.enabled or listing_status is distinct from 'approved' then return false; end if;
    if not already_visible and (
      select count(*) from public.connect_cards where listing_id = p_listing_id and is_public
    ) >= entitlement.max_active_cards then return false; end if;
  end if;

  update public.connect_cards set is_public = p_publish, updated_at = now() where id = p_card_id and listing_id = p_listing_id;
  return found;
end;
$$;
revoke all on function public.connect_set_visibility(text,uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.connect_set_visibility(text,uuid,uuid,boolean) to service_role;

-- Projection deliberately omits owner ID, contact drafts and billing state.
create view public.connect_public_cards with (security_invoker = true) as
select c.id, c.listing_id, c.slug, a.public_slug as business_slug, l.name as company, l.photo_url as company_photo,
       c.name, c.job_title, c.department, c.work_email, c.work_phone, c.work_whatsapp, c.photo_url, c.quick_links
from public.connect_cards c
join public.connect_accounts a on a.listing_id = c.listing_id
join public.listings l on l.id = a.listing_id
where c.is_public and a.enabled and l.status = 'approved' and l.owner_id = a.activated_owner_id;
revoke all on public.connect_public_cards from public, anon, authenticated;
grant select on public.connect_public_cards to service_role;
