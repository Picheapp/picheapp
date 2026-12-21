-- Manual migration only. Do not add to the Vercel build; verify against staging first.
begin;
create index if not exists pichea_tickets_active_event_idx on public.tickets (event_id, ticket_type_id) where status <> 'cancelled';

-- Serialize new reservations and occurrence mutations on the relevant parent event.
-- Protect existing app versions and all other insert callers, not just the form.
create or replace function public.pichea_guard_event_ticket_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  e public.events%rowtype;
  t public.ticket_types%rowtype;
  unit_price numeric;
begin
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'pichea_event_requires_read_committed';
  end if;
  select * into e from public.events where id = new.event_id for update;
  if not found or e.status <> 'approved' then raise exception 'pichea_event_unavailable'; end if;
  if new.qty is null or new.qty < 1 or new.qty > 10 then raise exception 'pichea_event_quantity'; end if;
  unit_price := e.price;
  if new.ticket_type_id is not null then
    select * into t from public.ticket_types where id = new.ticket_type_id and event_id = e.id;
    if not found then raise exception 'pichea_event_ticket_type'; end if;
    unit_price := t.price;
    if t.capacity is not null and new.qty + (select coalesce(sum(qty),0) from public.tickets where event_id=e.id and ticket_type_id=t.id and status<>'cancelled') > t.capacity
      then raise exception 'pichea_event_sold_out'; end if;
  elsif exists (select 1 from public.ticket_types where event_id=e.id) then
    raise exception 'pichea_event_ticket_type';
  end if;
  if new.amount <> pg_catalog.round(unit_price * new.qty,2) or new.status <> (case when new.amount > 0 then 'reserved' else 'paid' end)
    then raise exception 'pichea_event_price_changed'; end if;
  if e.capacity is not null and new.qty + (select coalesce(sum(qty),0) from public.tickets where event_id=e.id and status<>'cancelled') > e.capacity
    then raise exception 'pichea_event_sold_out'; end if;
  return new;
end;
$$;
revoke all on function public.pichea_guard_event_ticket_insert() from public, anon, authenticated;
drop trigger if exists pichea_guard_event_ticket_insert on public.tickets;
create trigger pichea_guard_event_ticket_insert before insert on public.tickets for each row execute function public.pichea_guard_event_ticket_insert();

create or replace function public.pichea_update_event_occurrence(
  p_event uuid, p_actor uuid, p_admin boolean, p_ticket_type uuid, p_price numeric, p_capacity integer, p_cancel boolean
) returns text language plpgsql security invoker set search_path = ''
as $$
declare
  e public.events%rowtype;
  has_types boolean;
  active_qty bigint;
begin
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
    return 'unavailable';
  end if;
  select * into e from public.events where id=p_event for update;
  if not found or e.series_id is null or (e.owner_id is distinct from p_actor and p_admin is distinct from true) then return 'missing'; end if;
  if e.status not in ('pending','approved') or e.starts_at <= pg_catalog.clock_timestamp() then return 'closed'; end if;
  select coalesce(sum(qty),0) into active_qty from public.tickets where event_id=e.id and status<>'cancelled';
  if p_cancel then
    -- Refuse any active reservation or admission. Never cancel/refund a ticket implicitly.
    if active_qty > 0 or exists (select 1 from public.tickets where event_id=e.id and status<>'cancelled') then return 'active'; end if;
    update public.events set status='cancelled' where id=e.id;
    return 'cancelled';
  end if;
  if p_capacity is not null and (p_capacity < 1 or p_capacity > 1000000) then return 'invalid'; end if;
  if p_price is not null and (p_price < 0 or p_price > 999999.99 or p_price <> pg_catalog.round(p_price,2)) then return 'invalid'; end if;
  select exists (select 1 from public.ticket_types where event_id=e.id) into has_types;
  if p_ticket_type is not null then
    if p_price is null or not exists (select 1 from public.ticket_types where id=p_ticket_type and event_id=e.id) then return 'invalid'; end if;
    if p_capacity is not null and (select coalesce(sum(qty),0) from public.tickets where event_id=e.id and ticket_type_id=p_ticket_type and status<>'cancelled') > p_capacity
      then return 'capacity'; end if;
    update public.ticket_types set price=p_price,capacity=p_capacity where id=p_ticket_type and event_id=e.id;
    update public.events set price=(select min(price) from public.ticket_types where event_id=e.id) where id=e.id;
  else
    if has_types <> (p_price is null) then return 'invalid'; end if;
    if p_capacity is not null and active_qty > p_capacity then return 'capacity'; end if;
    update public.events set price=coalesce(p_price,price), capacity=p_capacity where id=e.id;
  end if;
  return 'saved';
end;
$$;
revoke all on function public.pichea_update_event_occurrence(uuid,uuid,boolean,uuid,numeric,integer,boolean) from public, anon, authenticated;
grant execute on function public.pichea_update_event_occurrence(uuid,uuid,boolean,uuid,numeric,integer,boolean) to service_role;
commit;
