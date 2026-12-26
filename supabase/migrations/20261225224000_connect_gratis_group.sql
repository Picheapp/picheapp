-- Operator-reviewed GRATIS2027. Apply after the Connect promotions migration.
-- Shared campaign code is never eligible in the generic self-service RPC.
update public.connect_promo_codes set active=false where code='GRATIS2027' and active;
alter table public.connect_promo_codes drop constraint if exists connect_gratis_group_review_required;
alter table public.connect_promo_codes add constraint connect_gratis_group_review_required check (code<>'GRATIS2027' or not active);

create table if not exists public.connect_gratis_members (
  listing_id text primary key references public.connect_accounts(listing_id) on delete cascade,
  card_id uuid not null unique references public.connect_cards(id) on delete cascade,
  email text not null check (length(email) <= 254 and email = lower(btrim(email)))
);
alter table public.connect_gratis_members enable row level security;
revoke all on public.connect_gratis_members from public, anon, authenticated;
grant select on public.connect_gratis_members to service_role;

create or replace function public.connect_approve_gratis_group(p_listing text, p_owner uuid, p_slug text)
returns text language plpgsql set search_path = pg_catalog, public as $fn$
declare current_owner uuid; listing_state text;
begin
  select owner_id,status into current_owner,listing_state from public.listings where id=p_listing for update;
  if current_owner is null or current_owner is distinct from p_owner or listing_state is distinct from 'approved' then return 'listing'; end if;
  if exists (select 1 from public.connect_accounts where listing_id=p_listing)
    or exists (select 1 from public.connect_promo_redemptions where listing_id=p_listing and code='GRATIS2027') then return 'existing'; end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug)>60 or p_slug='c' then return 'slug'; end if;
  insert into public.connect_accounts (listing_id,activated_owner_id,public_slug,max_active_cards,enabled)
  values (p_listing, current_owner, p_slug, 2, true);
  insert into public.connect_brands (listing_id,allowed) values (p_listing,true);
  insert into public.connect_promo_redemptions (code,listing_id,owner_id,free_until)
  values ('GRATIS2027',p_listing,current_owner,now()+make_interval(days => 365));
  update public.connect_promo_codes set uses=uses+1 where code='GRATIS2027';
  return 'ok';
exception when unique_violation then return 'slug';
end
$fn$;
revoke all on function public.connect_approve_gratis_group(text,uuid,text) from public, anon, authenticated;
grant execute on function public.connect_approve_gratis_group(text,uuid,text) to service_role;

create or replace function public.connect_assign_gratis_member(p_listing text,p_actor uuid,p_card uuid,p_email text)
returns boolean language plpgsql set search_path = pg_catalog, public as $fn$
declare owner uuid;
begin
  if p_actor is null then return false; end if;
  select owner_id into owner from public.listings where id=p_listing for update;
  if owner is null or owner is distinct from p_actor then return false; end if;
  if p_card is null then
    delete from public.connect_gratis_members where listing_id=p_listing;
    return true;
  end if;
  if p_email is null or length(p_email)>254 or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then return false; end if;
  if not exists (select 1 from public.connect_cards where id=p_card and listing_id=p_listing) or
    not exists (select 1 from public.connect_accounts a join public.connect_promo_redemptions r on r.listing_id=a.listing_id
      where a.listing_id=p_listing and a.enabled and a.activated_owner_id=owner and r.owner_id=owner
      and r.code='GRATIS2027' and r.ended_at is null and r.free_until > now()) then return false; end if;
  insert into public.connect_gratis_members(listing_id,card_id,email) values(p_listing,p_card,lower(btrim(p_email)))
  on conflict (listing_id) do update set card_id=excluded.card_id,email=excluded.email;
  return true;
end
$fn$;
revoke all on function public.connect_assign_gratis_member(text,uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.connect_assign_gratis_member(text,uuid,uuid,text) to service_role;

create or replace function public.connect_gratis_member_cards(p_email text)
returns table(card_id uuid,name text,job_title text,work_phone text,work_email text,slug text,business_slug text,company text,is_public boolean)
language sql stable set search_path = pg_catalog, public as $fn$
  select c.id,c.name,c.job_title,c.work_phone,c.work_email,c.slug,a.public_slug,l.name,(c.is_public and l.status='approved')
  from public.connect_gratis_members m
  join public.connect_cards c on c.id = m.card_id and c.listing_id = m.listing_id
  join public.connect_accounts a on a.listing_id=m.listing_id and a.enabled
  join public.listings l on l.id=m.listing_id and l.owner_id=a.activated_owner_id
  join public.connect_promo_redemptions r on r.listing_id=m.listing_id and r.owner_id=l.owner_id and r.code='GRATIS2027'
  where m.email = lower(btrim(p_email)) and r.ended_at is null and r.free_until > now()
$fn$;
revoke all on function public.connect_gratis_member_cards(text) from public, anon, authenticated;
grant execute on function public.connect_gratis_member_cards(text) to service_role;

create or replace function public.connect_edit_gratis_member_card(p_email text,p_card uuid,p_name text,p_title text,p_phone text,p_work_email text)
returns boolean language plpgsql set search_path = pg_catalog, public as $fn$
declare locked_listing text;
begin
  select listing_id into locked_listing from public.connect_gratis_members where card_id=p_card for update;
  if not found or not exists(select 1 from public.connect_gratis_member_cards(p_email) where card_id=p_card) then return false; end if;
  update public.connect_cards set name=p_name,job_title=p_title,work_phone=p_phone,work_email=p_work_email,updated_at=now()
    where id=p_card and listing_id=locked_listing;
  return found;
end
$fn$;
revoke all on function public.connect_edit_gratis_member_card(text,uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.connect_edit_gratis_member_card(text,uuid,text,text,text,text) to service_role;
notify pgrst, 'reload schema';
