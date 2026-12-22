-- Apply after the Connect pilot and listing_team. Keep roster emails private.
begin;
alter table public.connect_accounts add column if not exists brand_color text not null default '#2849BC' check(brand_color ~ '^#[a-fA-F0-9]{6}$'),
  add column if not exists logo_url text check(length(logo_url)<=1024);
alter table public.connect_cards add column if not exists card_kind text not null default 'business'
  check(card_kind in ('business','provider','manager','employee')),
  add column if not exists member_email text;

create or replace function public.digital_save(p_listing_id text,p_card_id uuid,p_actor uuid,p_data jsonb)
returns uuid language plpgsql set search_path = pg_catalog,public as $$
declare saved uuid; kind text:=p_data->>'card_kind'; member text:=nullif(p_data->>'member_email','');
begin
  if kind is null or kind not in ('business','provider','manager','employee') then return null; end if;
  if kind in ('manager','employee') or member is not null then
    perform 1 from public.listing_team where listing_id=p_listing_id and email=member for share;
    if not found or kind='business' then return null; end if;
  end if;
  saved:=public.connect_save_draft(p_listing_id,p_card_id,p_actor,p_data);
  update public.connect_cards set card_kind=kind,member_email=member where id=saved;
  return saved;
end $$;
revoke all on function public.digital_save(text,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.digital_save(text,uuid,uuid,jsonb) to service_role;

create or replace function public.digital_unassign() returns trigger language plpgsql set search_path=pg_catalog,public as $$
begin
  update public.connect_cards set is_public=false,member_email=null,updated_at=now()
    where listing_id=old.listing_id and member_email=old.email;
  return old;
end $$;
drop trigger if exists digital_roster_removal on public.listing_team;
create trigger digital_roster_removal after delete or update of email,listing_id on public.listing_team
for each row execute function public.digital_unassign();

alter table public.connect_cards drop constraint if exists digital_assignment;
alter table public.connect_cards add constraint digital_assignment check(not is_public or card_kind not in ('manager','employee') or member_email is not null);
create or replace view public.connect_public_cards with (security_invoker = true) as
select c.id,c.listing_id,c.slug,a.public_slug as business_slug,l.name as company,coalesce(a.logo_url,l.photo_url) as company_photo,
 c.name,c.job_title,c.department,c.work_email,c.work_phone,c.work_whatsapp,c.photo_url,c.quick_links,a.brand_color
from public.connect_cards c join public.connect_accounts a using(listing_id)
join public.listings l on l.id=a.listing_id
where c.is_public and a.enabled and l.status='approved' and l.owner_id=a.activated_owner_id;

create table if not exists public.digital_contacts(
 id uuid primary key default gen_random_uuid(),
 listing_id text not null references public.connect_accounts on delete cascade,
 owner_id uuid not null,
 card_id uuid references public.connect_cards on delete set null,
 name text not null check(length(name) between 1 and 100),
 email text, phone text, company text, job text,
 source text not null check(source in ('exchange','scan','manual')),
 created_at timestamptz not null default now(),
 stage text not null default 'new' check(stage in ('new','contacted','closed')),
 follow_up date, notes text check(length(notes)<=1000),
 check(email is not null or phone is not null)
);
create index if not exists digital_contacts_by_listing on public.digital_contacts(listing_id,owner_id,created_at desc);
create index if not exists digital_contacts_by_card on public.digital_contacts(card_id,created_at desc);
alter table public.digital_contacts enable row level security;
revoke all on public.digital_contacts from public,anon,authenticated;
grant select,insert,update,delete on public.digital_contacts to service_role;

create or replace function public.digital_exchange(p_card uuid,p_name text,p_email text,p_phone text,p_company text)
returns boolean language plpgsql set search_path=pg_catalog,public as $$
declare business text; recipient uuid;
begin
  select v.listing_id,a.activated_owner_id into business,recipient
    from public.connect_public_cards v join public.connect_accounts a using(listing_id)
    where v.id=p_card for update of a;
  if not found then return false; end if;
  if (select count(*) from public.digital_contacts where card_id=p_card and created_at>now()-interval '1 minute')>=12 then return false; end if;
  if exists(select 1 from public.digital_contacts where card_id=p_card and created_at>now()-interval '1 day'
       and (lower(email)=lower(p_email) or phone=p_phone)) then return true; end if;
  insert into public.digital_contacts(listing_id,owner_id,card_id,name,email,phone,company,source)
    values(business,recipient,p_card,p_name,p_email,p_phone,p_company,'exchange');
  return true;
end $$;
revoke all on function public.digital_exchange(uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.digital_exchange(uuid,text,text,text,text) to service_role;
commit;
