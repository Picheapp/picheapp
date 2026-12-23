create extension if not exists pg_cron;
create or replace function agenda.deliver_app() returns void language sql set search_path=pg_catalog as $$
 with due as (
  select o.id from agenda.outbox o join agenda.shop s on s.id=o.shop
  join public.listings l on l.id=s.id and s.owner=l.owner_id
  left join agenda.visit v on v.id=o.visit
  where o.channel='app' and o.sent is null and o.at_time<=now() and o.recipient is not null
  and s.enabled and l.status='approved' and (o.lease is null or o.lease<now())
  and (o.visit is null or (v.state='confirmed' and v.start_at>now()) or
    (v.state in ('cancelled','done') and o.body not like '¿Te gustaría%') or
    (v.state='done' and v.marketing and not exists(select 1 from agenda.visit n
      where n.shop=v.shop and n.customer=v.customer and n.start_at>v.start_at and n.state in ('confirmed','done','hold'))))
  order by o.at_time limit 100 for update of o skip locked
 ), batch as (
  update agenda.outbox o set sent=now() from due where o.id=due.id returning o.*
 )
 insert into public.notifications(user_id,text,href)
 select recipient,body,'/citas/'||shop from batch;
$$;
revoke all on function agenda.deliver_app() from public,anon,authenticated;
select cron.schedule('pichea_booking_pro_app','* * * * *','select agenda.deliver_app()');
