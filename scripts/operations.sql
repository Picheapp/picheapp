-- Operaciones, comunidad y recompensas. Acceso exclusivamente desde servidor.
create table if not exists public.floor_tables (
 id uuid primary key default gen_random_uuid(), listing_id text not null references public.listings(id) on delete cascade,
 label text not null check(length(label) between 1 and 30), zone text not null default 'Salón' check(length(zone) between 1 and 40),
 seats int not null check(seats between 1 and 20), x int not null check(x between 1 and 8), y int not null check(y between 1 and 8),
 shape text not null default 'round' check(shape in ('round','rect')),
 state text not null default 'available' check(state in ('available','occupied','cleaning','blocked')),
 party_size int not null default 0 check(party_size between 0 and seats),
 booking_id uuid unique references public.bookings(id) on delete set null,
 waitlist_id uuid unique references public.waitlist_entries(id) on delete set null,
 unique(listing_id,zone,x,y), unique(listing_id,label),
 check(booking_id is null or waitlist_id is null)
);
create table if not exists public.crm_contacts (
 listing_id text not null references public.listings(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 stage text not null default 'new' check(stage in ('new','followup','returning','closed')),
 notes text not null default '' check(length(notes)<=1500), follow_up date,
 updated_at timestamptz not null default now(), primary key(listing_id,user_id)
);
create table if not exists public.crm_consents (
 listing_id text not null references public.listings(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 phone text not null check(phone ~ '^\+[1-9][0-9]{7,14}$'),
 created_at timestamptz not null default now(), primary key(listing_id,user_id)
);
create table if not exists public.community_posts (
 id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.community_profiles(id) on delete cascade,
 listing_id text references public.listings(id) on delete set null,
 body text not null check(length(body) between 10 and 1000),
 state text not null default 'pending' check(state in ('pending','published','hidden')),
 created_at timestamptz not null default now()
);
create index if not exists community_posts_state_idx on public.community_posts(state,created_at desc);
create index if not exists community_posts_profile_idx on public.community_posts(profile_id,created_at desc);
create table if not exists public.community_post_likes (
 post_id uuid not null references public.community_posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, primary key(post_id,user_id)
);
create table if not exists public.community_post_reports (
 post_id uuid not null references public.community_posts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 reason text not null check(length(reason) between 3 and 400), created_at timestamptz not null default now(),
 primary key(post_id,user_id)
);
create table if not exists public.elite_members (
 profile_id uuid primary key references public.community_profiles(id) on delete cascade,
 state text not null default 'pending' check(state in ('pending','approved','rejected','revoked')),
 updated_at timestamptz not null default now()
);
create table if not exists public.reward_credits (
 booking_id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 earned_at timestamptz not null default now()
);
create index if not exists reward_credits_user_idx on public.reward_credits(user_id);
create table if not exists public.reward_offers (
 id uuid primary key default gen_random_uuid(), listing_id text not null references public.listings(id) on delete cascade,
 title text not null check(length(title) between 3 and 80), details text not null check(length(details) between 3 and 500),
 cost int not null check(cost between 1 and 100), stock int not null check(stock between 0 and 10000),
 active boolean not null default true, created_at timestamptz not null default now()
);
create index if not exists reward_offers_listing_idx on public.reward_offers(listing_id,active);
create table if not exists public.reward_redemptions (
 id uuid primary key default gen_random_uuid(), offer_id uuid references public.reward_offers(id) on delete set null,
 listing_id text not null, user_id uuid not null references auth.users(id) on delete cascade,
 title text not null, details text not null, cost int not null check(cost>0),
 state text not null default 'issued' check(state in ('issued','used')), created_at timestamptz not null default now(), used_at timestamptz
);
create index if not exists reward_redemptions_user_idx on public.reward_redemptions(user_id);
create index if not exists reward_redemptions_listing_idx on public.reward_redemptions(listing_id,state);
create table if not exists public.voice_settings (
 listing_id text primary key references public.listings(id) on delete cascade,
 enabled boolean not null default false, greeting text not null default '' check(length(greeting)<=220),
 faq text not null default '' check(length(faq)<=1500)
);
create table if not exists public.voice_usage (
 listing_id text not null references public.listings(id) on delete cascade,
 call_sid text not null, day date not null default (now() at time zone 'America/Puerto_Rico')::date,
 turns int not null default 1, primary key(listing_id,call_sid)
);
create index if not exists voice_usage_day_idx on public.voice_usage(listing_id,day);
do $$ declare t text; begin
 foreach t in array array['floor_tables','crm_contacts','crm_consents','community_posts','community_post_likes','community_post_reports','elite_members','reward_credits','reward_offers','reward_redemptions','voice_settings','voice_usage'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to service_role',t);
 end loop;
end $$;
create or replace function public.floor_transition(p_listing text,p_table uuid,p_state text,p_source text,p_ref uuid,p_guests int)
returns boolean language plpgsql security invoker set search_path='' as $$
declare t public.floor_tables; n int; begin
 select * into t from public.floor_tables where id=p_table and listing_id=p_listing for update;
 if not found then return false; end if;
 if p_state='occupied' then
  if t.state<>'available' then return false; end if;
  if p_source='booking' then
   select guests into n from public.bookings where id=p_ref and listing_id=p_listing and status='confirmed' and date=(now() at time zone 'America/Puerto_Rico')::date for update;
  elsif p_source='waitlist' then
   select guests into n from public.waitlist_entries where id=p_ref and listing_id=p_listing and state in ('waiting','ready') for update;
  elsif p_source='walkin' then n=p_guests;
  else return false; end if;
  if n is null or n<1 or n>t.seats then return false; end if;
  update public.floor_tables set state='occupied',party_size=n,booking_id=case when p_source='booking' then p_ref end,waitlist_id=case when p_source='waitlist' then p_ref end where id=t.id;
  if p_source='waitlist' then update public.waitlist_entries set state='seated' where id=p_ref; end if;
 elsif p_state in ('available','cleaning','blocked') then
  update public.floor_tables set state=p_state,party_size=0,booking_id=null,waitlist_id=null where id=t.id;
 else return false; end if;
 return true;
end $$;
create or replace function public.claim_reward_credits(p_user uuid)
returns int language plpgsql security invoker set search_path='' as $$
declare n int; begin
 perform 1 from public.profiles where id=p_user and not banned for update;
 if not found then return 0; end if;
 insert into public.reward_credits(booking_id,user_id)
 select b.id,p_user from public.bookings b join public.listings l on l.id=b.listing_id
 where b.user_id=p_user and b.status='confirmed' and b.checked_in=true and b.date<=(now() at time zone 'America/Puerto_Rico')::date
 and l.status='approved' and l.owner_id is distinct from p_user
 on conflict do nothing;
 get diagnostics n=row_count; return n;
end $$;
create or replace function public.redeem_reward(p_user uuid,p_offer uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare o public.reward_offers; balance bigint; result uuid; begin
 perform 1 from public.profiles where id=p_user and not banned for update;
 if not found then return null; end if;
 select r.* into o from public.reward_offers r join public.listings l on l.id=r.listing_id and l.status='approved'
 where r.id=p_offer and r.active and r.stock>0 and l.owner_id is distinct from p_user for update of r;
 if not found then return null; end if;
 select (select count(*) from public.reward_credits where user_id=p_user)-(select coalesce(sum(cost),0) from public.reward_redemptions where user_id=p_user) into balance;
 if balance<o.cost then return null; end if;
 update public.reward_offers set stock=stock-1 where id=o.id;
 insert into public.reward_redemptions(offer_id,listing_id,user_id,title,details,cost) values(o.id,o.listing_id,p_user,o.title,o.details,o.cost) returning id into result;
 return result;
end $$;
create or replace function public.track_voice_turn(p_listing text,p_call text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare n int; d date:=(now() at time zone 'America/Puerto_Rico')::date; begin
 perform 1 from public.voice_settings where listing_id=p_listing and enabled for update;
 if not found then return false; end if;
 if (select coalesce(sum(turns),0) from public.voice_usage where listing_id=p_listing and day=d)>=100 then return false; end if;
 insert into public.voice_usage(listing_id,call_sid,day) values(p_listing,p_call,d)
 on conflict(listing_id,call_sid) do update set turns=public.voice_usage.turns+1 where public.voice_usage.turns<5 returning turns into n;
 return n is not null;
end $$;
revoke all on function public.floor_transition(text,uuid,text,text,uuid,int),public.claim_reward_credits(uuid),public.redeem_reward(uuid,uuid),public.track_voice_turn(text,text) from public,anon,authenticated;
grant execute on function public.floor_transition(text,uuid,text,text,uuid,int),public.claim_reward_credits(uuid),public.redeem_reward(uuid,uuid),public.track_voice_turn(text,text) to service_role;
-- Un aviso interno por fecha de seguimiento, sin enviar mensajes externos.
alter table public.crm_contacts add column if not exists notified_for date;
create or replace function public.crm_due_notices()
returns int language plpgsql security invoker set search_path='' as $$
declare n int; begin
 with due as (
  update public.crm_contacts c set notified_for=c.follow_up
  from public.listings l where c.listing_id=l.id and l.owner_id is not null
    and c.stage<>'closed' and c.follow_up<=(now() at time zone 'America/Puerto_Rico')::date
    and c.notified_for is distinct from c.follow_up
  returning l.owner_id,c.listing_id
 ), notices as (
  insert into public.notifications(user_id,text,href)
  select owner_id, 'Tienes '||count(*)||' seguimiento(s) pendiente(s) en el CRM de Pichea.', '/panel/clientes'
  from due group by owner_id returning id
 )
 select count(*) into n from notices;
 return n;
end $$;
revoke all on function public.crm_due_notices() from public,anon,authenticated;
grant execute on function public.crm_due_notices() to service_role;
create or replace view public.community_post_like_counts with (security_invoker=true) as
 select post_id,count(*)::int as likes from public.community_post_likes group by post_id;
revoke all on public.community_post_like_counts from public,anon,authenticated;
grant select on public.community_post_like_counts to service_role;
