-- Run explicitly against an isolated staging database first. Never run this from a build hook.
begin;

alter table public.payments
  add column if not exists stripe_checkout_id text,
  add column if not exists stripe_livemode boolean;

-- Record the payment method before any admin can manually activate a Checkout-funded ad.
alter table public.ad_campaigns
  add column if not exists stripe_checkout_required boolean not null default false;

update public.ad_campaigns a set stripe_checkout_required = true
where not a.stripe_checkout_required and exists (
  select 1 from public.payments p where p.kind = 'ad' and p.provider = 'stripe'
    and p.ref = a.id::text
);

create unique index if not exists payments_stripe_checkout_id_unique
  on public.payments (stripe_checkout_id) where stripe_checkout_id is not null;

create or replace function public.pichea_settle_stripe_checkout(
  p_payment_id uuid, p_session_id text, p_livemode boolean, p_amount_total bigint, p_currency text
) returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  p public.payments%rowtype;
begin
  -- Concurrent deliveries for the same Checkout session are serialized here.
  select * into p from public.payments where id = p_payment_id for update;
  if not found or p.provider <> 'stripe' or p.user_id is null
    or p_session_id is null or p.stripe_checkout_id is distinct from p_session_id
    or p_livemode is null or p.stripe_livemode is distinct from p_livemode
    or p_amount_total is null or p_amount_total <= 0
    or round(p.amount * 100) <> p_amount_total
    or p_currency is distinct from 'usd' or p.currency is distinct from p_currency
  then return 'mismatch';
  end if;
  if p.status = 'paid' then return 'duplicate'; end if;
  if p.status <> 'pending' or p.ref is null then return 'ineligible'; end if;

  case p.kind
    when 'ticket' then
      update public.tickets set status = 'paid'
      where id = p.ref::uuid and user_id = p.user_id and status = 'reserved'
        and round(amount * 100) = p_amount_total;
    when 'order' then
      update public.orders set paid = true
      where id = p.ref::uuid and buyer_id = p.user_id and not paid and status <> 'cancelled'
        and round(total * 100) = p_amount_total;
    when 'boost' then
      update public.classifieds set boosted = true
      where id = p.ref::uuid and owner_id = p.user_id and status in ('pending','approved');
    when 'ad' then
      update public.ad_campaigns set status = 'active',
        starts = (now() at time zone 'America/Puerto_Rico')::date,
        ends = (now() at time zone 'America/Puerto_Rico')::date + days
      where id = p.ref::uuid and owner_id = p.user_id and status = 'pending'
        and stripe_checkout_required and round(budget * 100) = p_amount_total;
    when 'plan:pro', 'plan:premium' then
      update public.listings set plan = split_part(p.kind, ':', 2), featured = true,
        plan_until = greatest(now(), plan_until) + interval '30 days'
      where id = p.ref and owner_id = p.user_id;
    else return 'ineligible';
  end case;
  if not found then return 'ineligible'; end if;

  update public.profiles
    set points = points + round(p.amount)::int,
        role = case when p.kind in ('plan:pro','plan:premium') and role = 'user' then 'business' else role end
    where id = p.user_id;
  if p.kind = 'ad' then
    insert into public.notifications (user_id, text, href)
      values (p.user_id, 'Tu anuncio de Pichea está activo.', '/panel/anuncios');
  end if;
  insert into public.notifications (user_id, text, href)
    values (p.user_id, 'Pago recibido: $' || p.amount::text, '/perfil?tab=pagos');
  update public.payments set status = 'paid', provider_ref = p_session_id where id = p.id;
  return 'paid';
end;
$$;

revoke all on function public.pichea_settle_stripe_checkout(uuid, text, boolean, bigint, text)
  from public, anon, authenticated;
grant execute on function public.pichea_settle_stripe_checkout(uuid, text, boolean, bigint, text)
  to service_role;

commit;
