-- Apply manually in the isolated database first; no deployment hook executes this.
-- Record payment independently of approval. A cancelled reservation stays cancelled.
begin;
create or replace function public.pichea_sync_booking_paid()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  -- refs are text because payments serve multiple product families. Skip malformed
  -- or historical detached references without losing the receipt for a settled charge.
  if new.ref is null
     or new.ref !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or new.user_id is null then
    return new;
  end if;

  update public.bookings as b
     set paid = true
   where b.id = new.ref::uuid
     and b.user_id = new.user_id
     and not b.paid;
  return new;
end;
$$;
revoke all on function public.pichea_sync_booking_paid() from public, anon, authenticated;
drop trigger if exists pichea_sync_booking_paid on public.payments;
create trigger pichea_sync_booking_paid
after update of status on public.payments
for each row when (old.status = 'pending' and new.status = 'paid'
                   and new.kind = 'booking' and new.provider = 'stripe')
execute function public.pichea_sync_booking_paid();
commit;
