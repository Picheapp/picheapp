-- Manual, not invoked by Vercel. Only applies to slot-mode reservations.
begin;
alter table public.resources add column if not exists booking_schedule jsonb;
create index if not exists pichea_bookings_active_slot on public.bookings(listing_id, date, time) where status <> 'cancelled';

create or replace function public.pichea_lock_booking_resources() returns trigger
language plpgsql volatile security definer set search_path = pg_catalog as $$
begin
 if current_setting('transaction_isolation') <> 'read committed' then raise exception 'pichea_booking_isolation'; end if;
 if tg_op = 'INSERT' then perform 1 from public.listings where id = new.listing_id for update; return new; end if;
 if tg_op = 'DELETE' then perform 1 from public.listings where id = old.listing_id for update; return old; end if;
 perform 1 from public.listings where id in (old.listing_id,new.listing_id) order by id for update;
 return new;
end; $$;
revoke all on function public.pichea_lock_booking_resources() from public, anon, authenticated;

create or replace function public.pichea_slot_schedule_allows(schedule jsonb, moment timestamp, finish timestamp) returns boolean
language sql stable set search_path = pg_catalog as $$
 select (coalesce(schedule -> 'week','null'::jsonb) = 'null'::jsonb or (
  moment >= moment::date + ((case when jsonb_typeof(schedule -> 'week') = 'array' then schedule -> 'week' -> extract(dow from moment)::int else schedule -> 'week' -> extract(dow from moment)::int::text end) ->> 'start')::time
  and finish <= moment::date + ((case when jsonb_typeof(schedule -> 'week') = 'array' then schedule -> 'week' -> extract(dow from moment)::int else schedule -> 'week' -> extract(dow from moment)::int::text end) ->> 'end')::time
 )) is true and not exists (select 1 from jsonb_array_elements(coalesce(schedule -> 'blocks','[]'::jsonb)) as block
  where block ->> 'date' = to_char(moment,'YYYY-MM-DD') and (
    (coalesce(block ->> 'start','') = '' and coalesce(block ->> 'end','') = '') or
    (moment < moment::date + nullif(block ->> 'end','')::time and finish > moment::date + nullif(block ->> 'start','')::time)
  ));
$$;
revoke all on function public.pichea_slot_schedule_allows(jsonb,timestamp,timestamp) from public, anon, authenticated;

create or replace function public.pichea_guard_booking_slot() returns trigger
language plpgsql volatile security definer set search_path = pg_catalog as $$
declare l public.listings%rowtype; slot_start timestamp; slot_end timestamp; resources_total bigint; eligible_total bigint; allocated bigint; first_free uuid; requested_free boolean; has_schedule boolean;
begin
 if new.status = 'cancelled' then return new; end if;
 if tg_op = 'UPDATE' then
   if old.status <> 'cancelled' and (new.listing_id,new.date,new.time,new.resource_id) is not distinct from (old.listing_id,old.date,old.time,old.resource_id) then return new; end if;
   -- Retain existing reservations after ON DELETE SET NULL. They still consume capacity.
   if old.resource_id is not null and new.resource_id is null and
      (new.listing_id,new.date,new.time,new.status) is not distinct from (old.listing_id,old.date,old.time,old.status) and
      not exists (select 1 from public.resources where id=old.resource_id) then return new; end if;
 end if;
 -- Non-slot flows keep their current semantics.
 select * into l from public.listings where id=new.listing_id and booking_mode='slot' for update;
 if not found then return new; end if;
 if current_setting('transaction_isolation') <> 'read committed' then raise exception 'pichea_booking_isolation'; end if;
 if l.status is distinct from 'approved' or l.bookable is distinct from true or new.time is null or new.time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'pichea_booking_unavailable'; end if;
 slot_start := new.date + new.time::time;
 slot_end := slot_start + make_interval(mins => greatest(15,least(240,coalesce(nullif(l.slot_minutes,0),60))));
 with rs as materialized (select id,booking_schedule,public.pichea_slot_schedule_allows(booking_schedule,slot_start,slot_end) as eligible from public.resources where listing_id=new.listing_id and active),
 existing as materialized (select resource_id from public.bookings where listing_id=new.listing_id and date=new.date and time=new.time and status<>'cancelled' and id is distinct from new.id)
 select (select count(*) from rs),(select count(*) from rs where eligible),
        (select count(*) from existing e where e.resource_id is null or not exists (select 1 from rs) or exists(select 1 from rs r where r.eligible and r.id=e.resource_id)),
        (select r.id from rs r where r.eligible and not exists(select 1 from existing e where e.resource_id=r.id) order by r.id limit 1),
        exists(select 1 from rs r where r.id=new.resource_id and r.eligible and not exists(select 1 from existing e where e.resource_id=r.id)),
        exists(select 1 from rs where booking_schedule is not null)
 into resources_total, eligible_total, allocated, first_free, requested_free, has_schedule;
 if allocated >= (case when resources_total=0 then 1 else eligible_total end) or (new.resource_id is not null and not requested_free) then raise exception 'pichea_booking_capacity'; end if;
 if new.resource_id is null and has_schedule then new.resource_id:=first_free; end if;
 if new.resource_id is not null then select name into new.resource_name from public.resources where id=new.resource_id; end if;
 return new;
end; $$;
revoke all on function public.pichea_guard_booking_slot() from public, anon, authenticated;
drop trigger if exists pichea_serialize_booking_resources on public.resources;
create trigger pichea_serialize_booking_resources before insert or update or delete on public.resources for each row execute function public.pichea_lock_booking_resources();
drop trigger if exists pichea_guard_booking_slot_capacity on public.bookings;
create trigger pichea_guard_booking_slot_capacity before insert or update of listing_id,date,time,resource_id,status on public.bookings for each row execute function public.pichea_guard_booking_slot();
commit;
