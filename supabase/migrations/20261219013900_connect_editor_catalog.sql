-- Pilot editor: serialize updates with activation and check current listing ownership.
create function public.connect_save_draft(p_listing_id text, p_card_id uuid, p_actor uuid, p_data jsonb)
returns uuid language plpgsql set search_path = pg_catalog, public as $$
declare owner uuid; entitled uuid; saved uuid;
begin
  if p_actor is null then return null; end if;
  select owner_id into owner from public.listings where id = p_listing_id for share;
  if owner is distinct from p_actor then return null; end if;
  select activated_owner_id into entitled from public.connect_accounts where listing_id = p_listing_id and enabled for update;
  if entitled is distinct from owner then return null; end if;
  if p_card_id is null then
    insert into public.connect_cards(listing_id,slug,name,job_title,department,work_email,work_phone,work_whatsapp,photo_url,quick_links)
    values (p_listing_id,p_data->>'slug',p_data->>'name',p_data->>'job_title',p_data->>'department',p_data->>'work_email',
      p_data->>'work_phone',p_data->>'work_whatsapp',p_data->>'photo_url',coalesce(p_data->'quick_links','[]'))
    returning id into saved;
  else
    update public.connect_cards set slug=p_data->>'slug',name=p_data->>'name',job_title=p_data->>'job_title',
      department=p_data->>'department',work_email=p_data->>'work_email',work_phone=p_data->>'work_phone',
      work_whatsapp=p_data->>'work_whatsapp',photo_url=p_data->>'photo_url',quick_links=coalesce(p_data->'quick_links','[]'),
      is_public=false,updated_at=now() where id=p_card_id and listing_id=p_listing_id returning id into saved;
  end if;
  return saved;
end;
$$;
revoke all on function public.connect_save_draft(text,uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.connect_save_draft(text,uuid,uuid,jsonb) to service_role;

create function public.connect_configure_pilot(p_listing_id text,p_slug text,p_limit integer,p_enabled boolean)
returns boolean language plpgsql set search_path = pg_catalog, public as $$
declare owner uuid; old_owner uuid;
begin
  if p_enabled is null or p_limit is null or p_limit not between 1 and 1000 then return false; end if;
  select owner_id into owner from public.listings where id=p_listing_id for update;
  if owner is null then return false; end if;
  select activated_owner_id into old_owner from public.connect_accounts where listing_id=p_listing_id for update;
  if found and old_owner is distinct from owner then return false; end if;
  if p_enabled and (select count(*) from public.connect_cards where listing_id=p_listing_id and is_public)>p_limit then return false; end if;
  insert into public.connect_accounts(listing_id,activated_owner_id,public_slug,max_active_cards,enabled)
  values(p_listing_id,owner,p_slug,p_limit,p_enabled)
  on conflict(listing_id) do update set public_slug=excluded.public_slug,max_active_cards=excluded.max_active_cards,enabled=excluded.enabled;
  return found;
end;
$$;
revoke all on function public.connect_configure_pilot(text,text,integer,boolean) from public, anon, authenticated;
grant execute on function public.connect_configure_pilot(text,text,integer,boolean) to service_role;

-- Separate catalog for Connect. Existing listing membership records and prices are untouched.
create table public.connect_plans (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  label text not null check (length(btrim(label)) between 1 and 60),
  max_active_cards integer check (max_active_cards between 1 and 1000),
  monthly_cents integer check (monthly_cents between 100 and 1000000),
  visible boolean not null default true,
  sort_order smallint not null default 0,
  check ((monthly_cents is null) = (max_active_cards is null))
);
insert into public.connect_plans(slug,label,max_active_cards,monthly_cents,sort_order) values
('individual','Individual',1,499,10),('business','Business',5,1999,20),
('professional','Professional',15,3999,30),('corporate','Corporate',50,9999,40),
('enterprise','Enterprise',null,null,50);
alter table public.connect_plans enable row level security;
revoke all on public.connect_plans from public, anon, authenticated;
grant select, insert, update on public.connect_plans to service_role;
