create table if not exists public.connect_card_contacts (
id uuid primary key default gen_random_uuid(), card_id uuid not null references public.connect_cards(id) on delete cascade,
recipient_id uuid not null, name text not null check(char_length(name) between 1 and 120),
email text check(char_length(email)<=254), phone text check(char_length(phone)<=32), note text check(char_length(note)<=500),
sender_key text not null, created_at timestamptz not null default now(), check(email is not null or phone is not null));
alter table public.connect_card_contacts enable row level security;
revoke all on public.connect_card_contacts from public, anon, authenticated;
grant select,insert on public.connect_card_contacts to service_role;
create index if not exists connect_contact_card_time on public.connect_card_contacts(card_id,created_at desc);
create index if not exists connect_contact_sender_time on public.connect_card_contacts(sender_key,created_at desc);
create or replace function public.connect_receive_card_contact(p_card_id uuid,p_name text,p_email text,p_phone text,p_note text,p_key text)
returns text language plpgsql security invoker set search_path = '' as $$
declare owner uuid;
begin
  if p_name is null or char_length(trim(p_name)) not between 1 and 120 or (p_email is null and p_phone is null)
     or p_key is null or p_key !~ '^[0-9a-f]{64}$' then return 'unavailable'; end if;
  select l.owner_id into owner from public.connect_public_cards c join public.listings l on l.id=c.listing_id
    join public.connect_profiles p on p.card_id=c.id join public.connect_accounts a on a.listing_id=l.id and a.activated_owner_id=l.owner_id
    where c.id=p_card_id and l.status='approved' and a.enabled and p.data->'capture'='true'::jsonb;
  if owner is null then return 'unavailable'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_key,911));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_card_id::text,912));
  if exists(select 1 from public.connect_card_contacts where card_id=p_card_id and recipient_id=owner and created_at>now()-interval '1 day'
    and ((p_email is not null and email=p_email) or (p_phone is not null and phone=p_phone))) then return 'sent'; end if;
  if (select count(*) from public.connect_card_contacts where sender_key=p_key and created_at>now()-interval '10 minutes')>=5
     or (select count(*) from public.connect_card_contacts where card_id=p_card_id and created_at>now()-interval '1 minute')>=15 then return 'limited'; end if;
  insert into public.connect_card_contacts(card_id,recipient_id,name,email,phone,note,sender_key)
    values(p_card_id,owner,trim(p_name),p_email,p_phone,p_note,p_key);
  return 'sent';
end; $$;
revoke all on function public.connect_receive_card_contact(uuid,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.connect_receive_card_contact(uuid,text,text,text,text,text) to service_role;