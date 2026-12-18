-- Pichea: private agenda/trips, customer cases and opt-in smart alerts.
create table if not exists public.personal_activities (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(length(title) between 2 and 100),
 day date not null, at_time text check(at_time is null or at_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
 notes text not null default '' check(length(notes)<=500), created_at timestamptz not null default now()
);
create index if not exists personal_activities_user_day_idx on public.personal_activities(user_id,day);
create table if not exists public.trip_plans (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(length(title) between 2 and 100), town text not null check(length(town)<=70), day date not null,
 budget numeric(10,2) check(budget is null or budget>=0 and budget<=100000),
 created_at timestamptz not null default now()
);
create index if not exists trip_plans_user_day_idx on public.trip_plans(user_id,day);
create table if not exists public.trip_stops (
 id uuid primary key default gen_random_uuid(), trip_id uuid not null references public.trip_plans(id) on delete cascade,
 listing_id text not null references public.listings(id) on delete cascade, position int not null default 1 check(position between 1 and 30),
 at_time text check(at_time is null or at_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
 notes text not null default '' check(length(notes)<=400), created_at timestamptz not null default now(), unique(trip_id,listing_id)
);
create index if not exists trip_stops_plan_idx on public.trip_stops(trip_id,position,created_at);
create table if not exists public.customer_cases (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 listing_id text not null references public.listings(id) on delete cascade,
 source_kind text not null check(source_kind in ('booking','order')), source_id uuid not null,
 category text not null check(category in ('service','cancellation','billing','quality','other')),
 subject text not null check(length(subject) between 3 and 100), body text not null check(length(body) between 10 and 1800),
 state text not null default 'submitted' check(state in ('submitted','reviewing','resolved','closed')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(user_id,source_kind,source_id)
);
create index if not exists customer_cases_user_idx on public.customer_cases(user_id,updated_at desc);
create index if not exists customer_cases_listing_idx on public.customer_cases(listing_id,state,updated_at desc);
create index if not exists customer_cases_state_idx on public.customer_cases(state,updated_at desc);
create table if not exists public.case_messages (
 id uuid primary key default gen_random_uuid(), case_id uuid not null references public.customer_cases(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete set null, role text not null check(role in ('customer','merchant','admin')),
 body text not null check(length(body) between 2 and 1800), created_at timestamptz not null default now()
);
create index if not exists case_messages_case_idx on public.case_messages(case_id,created_at);
create table if not exists public.smart_alert_rules (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('events','deals','reminders')),
 town text not null default '' check(length(town)<=70), locale text not null default 'es' check(locale in ('es','en')),
 enabled boolean not null default true, created_at timestamptz not null default now(),
 unique(user_id,kind,town), check(kind<>'reminders' or town='')
);
create index if not exists smart_alert_rules_enabled_idx on public.smart_alert_rules(enabled,kind);
create table if not exists public.smart_alert_deliveries (
 id uuid primary key default gen_random_uuid(), rule_id uuid not null references public.smart_alert_rules(id) on delete cascade,
 ref text not null check(length(ref)<=180), created_at timestamptz not null default now(), unique(rule_id,ref)
);
do $$ declare t text; begin
 foreach t in array array['personal_activities','trip_plans','trip_stops','customer_cases','case_messages','smart_alert_rules','smart_alert_deliveries'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to service_role',t);
 end loop;
end $$;
-- Transactional opt-in delivery. No external messages, no automatic reservation or payments.
create or replace function public.dispatch_smart_alerts(p_user uuid default null)
returns int language plpgsql security invoker set search_path='' as $$
declare n int; today date:=(now() at time zone 'America/Puerto_Rico')::date; begin
 with rules as (
  select a.* from public.smart_alert_rules a join public.profiles p on p.id=a.user_id and not p.banned
  where a.enabled and (p_user is null or a.user_id=p_user)
 ), candidates as (
  select a.id as rule_id,a.user_id,a.locale,'event:'||e.id as ref,e.title as title,'/eventos/'||e.id as href,'event' as kind,e.created_at as ord
  from rules a join public.events e on a.kind='events' and e.status='approved' and e.starts_at>=now()
   and e.created_at>=a.created_at and (a.town='' or lower(trim(e.town))=lower(a.town))
  union all
  select a.id,a.user_id,a.locale,'deal:'||d.id,d.title,'/ofertas/'||d.id,'deal',d.created_at
  from rules a join public.deals d on a.kind='deals' and d.status='approved' and d.ends_at>now()
   and (d.quantity is null or d.quantity=0 or d.sold<d.quantity) and d.created_at>=a.created_at
   join public.listings l on l.id=d.listing_id and l.status='approved' and (a.town='' or lower(trim(l.town))=lower(a.town))
  union all
  select a.id,a.user_id,a.locale,'personal:'||p.id||':'||p.day,p.title,'/perfil/calendario','reminder',p.created_at
  from rules a join public.personal_activities p on a.kind='reminders' and p.user_id=a.user_id and p.day between today and today+1
  union all
  select a.id,a.user_id,a.locale,'trip:'||t.id||':'||t.day,t.title,'/perfil/calendario','reminder',t.created_at
  from rules a join public.trip_plans t on a.kind='reminders' and t.user_id=a.user_id and t.day between today and today+1
  union all
  select a.id,a.user_id,a.locale,'booking:'||b.id||':'||b.date,l.name,'/perfil/calendario','reminder',b.created_at
  from rules a join public.bookings b on a.kind='reminders' and b.user_id=a.user_id and b.status='confirmed' and b.date between today and today+1
   join public.listings l on l.id=b.listing_id
  union all
  select distinct a.id,a.user_id,a.locale,'ticket:'||e.id||':'||e.starts_at::date,e.title,'/perfil/calendario','reminder',e.created_at
  from rules a join public.tickets t on a.kind='reminders' and t.user_id=a.user_id and t.status in ('paid','confirmed','valid')
   join public.events e on e.id=t.event_id and (e.starts_at at time zone 'America/Puerto_Rico')::date between today and today+1
 ), fresh as (
  select c.*,row_number() over(partition by c.rule_id order by c.ord desc,c.ref) as rank
  from candidates c where not exists(select 1 from public.smart_alert_deliveries d where d.rule_id=c.rule_id and d.ref=c.ref)
 ), sent as (
  insert into public.smart_alert_deliveries(rule_id,ref)
   select rule_id,ref from fresh where rank<=3
   on conflict(rule_id,ref) do nothing returning rule_id,ref
 ), notices as (
  insert into public.notifications(user_id,text,href)
   select f.user_id,(case when f.locale='en' then case f.kind when 'event' then 'New event: ' when 'deal' then 'New offer: ' else 'Upcoming calendar item: ' end
     else case f.kind when 'event' then 'Nuevo evento: ' when 'deal' then 'Nueva oferta: ' else 'Próxima actividad en tu calendario: ' end end)||left(f.title,180),f.href
   from fresh f join sent s using(rule_id,ref) returning id
 ) select count(*) into n from notices;
 return n;
end $$;
revoke all on function public.dispatch_smart_alerts(uuid) from public,anon,authenticated;
grant execute on function public.dispatch_smart_alerts(uuid) to service_role;
-- Update the case status and record the reason in one transaction.
create or replace function public.resolve_customer_case(p_case uuid,p_actor uuid,p_from text,p_to text,p_body text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if not ((p_from='submitted' and p_to in ('reviewing','resolved','closed')) or (p_from='reviewing' and p_to in ('resolved','closed')) or (p_from='resolved' and p_to in ('closed','reviewing'))) then return false; end if;
 update public.customer_cases set state=p_to,updated_at=now() where id=p_case and state=p_from;
 if not found then return false; end if;
 insert into public.case_messages(case_id,actor_id,role,body) values(p_case,p_actor,'admin',p_body);
 return true;
end $$;
revoke all on function public.resolve_customer_case(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.resolve_customer_case(uuid,uuid,text,text,text) to service_role;
