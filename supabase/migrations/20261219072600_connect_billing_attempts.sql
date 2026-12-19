-- Reserved checkout intent; does not grant access or enable billing.
create table public.connect_checkout_intents (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.listings(id) on delete cascade,
  owner_id uuid not null,
  plan_slug text not null references public.connect_plans(slug) on delete restrict,
  plan_label text not null,
  cents integer not null check (cents between 100 and 1000000),
  seats integer not null check (seats between 1 and 1000),
  state text not null default 'pending' check (state in ('pending','active','closed')),
  stripe_checkout_id text unique,
  stripe_subscription_id text unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create unique index connect_one_checkout_per_listing
 on public.connect_checkout_intents (listing_id) where state in ('pending','active');
alter table public.connect_checkout_intents enable row level security;
revoke all on public.connect_checkout_intents from public, anon, authenticated;
grant select, insert, update on public.connect_checkout_intents to service_role;

create function public.connect_begin_checkout(p_listing_id text,p_actor uuid,p_plan_slug text)
returns jsonb language plpgsql set search_path=pg_catalog,public as $$
declare own uuid; ls text; plan public.connect_plans%rowtype; item public.connect_checkout_intents%rowtype;
begin
  if p_actor is null then return null; end if;
  select l.owner_id,l.status into own,ls from public.listings l where l.id=p_listing_id for update;
  if own is distinct from p_actor or ls is distinct from 'approved' then return null; end if;
  select * into item from public.connect_checkout_intents
    where listing_id=p_listing_id and state in ('pending','active') for update;
  if found then
    if item.owner_id is distinct from own or item.state <> 'pending' or item.plan_slug is distinct from p_plan_slug or item.expires_at <= now() then
      -- Stripe must confirm a session has expired before creating a replacement.
      return null;
    end if;
  else
    select * into plan from public.connect_plans where slug=p_plan_slug and visible and monthly_cents is not null;
    if not found then return null; end if;
    insert into public.connect_checkout_intents(listing_id,owner_id,plan_slug,plan_label,cents,seats,expires_at)
    values(p_listing_id,p_actor,plan.slug,plan.label,plan.monthly_cents,plan.max_active_cards,date_trunc('second',now())+interval '60 minutes')
    returning * into item;
  end if;
  return jsonb_build_object('id',item.id,'label',item.plan_label,'cents',item.cents,'seats',item.seats,'expiresAt',extract(epoch from item.expires_at)::bigint);
end;
$$;
revoke all on function public.connect_begin_checkout(text,uuid,text) from public,anon,authenticated;
grant execute on function public.connect_begin_checkout(text,uuid,text) to service_role;
