-- Private schema. Server-only transactions. No grants to the Data API.
create schema if not exists agenda;
revoke all on schema agenda from public,anon,authenticated;
create table if not exists agenda.shop(
 id text primary key references public.listings(id) on delete restrict,
 owner uuid not null, enabled boolean not null default false, boost boolean not null default false,
 retain boolean not null default false,policy text not null default '', cutoff integer not null default 24, lead integer not null default 60,
 revision uuid not null default gen_random_uuid()
);
create table if not exists agenda.staff(
 id uuid primary key default gen_random_uuid(), shop text not null references agenda.shop,
 name text not null, email text not null, color text not null, days int[] not null,
 opens int not null, closes int not null, commission int not null check(commission between 0 and 10000),
 active boolean not null default true, unique(shop,id)
);
create table if not exists agenda.service(
 id uuid primary key default gen_random_uuid(), shop text not null references agenda.shop,
 name text not null, price int not null, deposit int not null, duration int not null, buffer int not null,
 gap int not null, offset_min int not null, extra boolean not null, consent text not null,
 question text not null, active boolean not null default true, staff uuid[] not null default '{}',
 unique(shop,id)
);
create table if not exists agenda.visit(
 id uuid primary key, shop text not null references agenda.shop, staff uuid not null, customer uuid,
 name text not null, email text not null, phone text not null, sms boolean not null,
 marketing boolean not null, start_at timestamptz not null, finish timestamptz not null,
 busy tstzmultirange not null, state text not null check(state in ('hold','confirmed','block','done','absent','cancelled','expired')),
 detail jsonb not null, amount int not null, paid int not null default 0, deposit int not null,
 commission int not null, referral int not null default 0, created timestamptz not null default now(),
 foreign key(shop,staff) references agenda.staff(shop,id),unique(shop,id),
 check(amount>=paid and paid>=0 and amount>=deposit and deposit>=0 and start_at<finish)
);
create index if not exists agenda_dates on agenda.visit(shop,start_at);
create index if not exists agenda_user on agenda.visit(customer,shop);
create index if not exists agenda_occupied on agenda.visit using gist(busy);
create table if not exists agenda.waiting(
 id uuid primary key default gen_random_uuid(),shop text not null,staff uuid not null,customer uuid not null,
 service uuid not null,day date not null,
 foreign key(shop,staff) references agenda.staff(shop,id),foreign key(shop,service) references agenda.service(shop,id),
 unique(shop,staff,customer,service,day)
);
create table if not exists agenda.client(
 shop text references agenda.shop, email text not null,name text not null,phone text not null,
 primary key(shop,email)
);
create table if not exists agenda.credit(
 code text primary key,shop text not null references agenda.shop,kind text not null check(kind in ('gift','package','membership')),
 email text not null,service uuid,remaining int not null check(remaining>=0),expires date not null,
 foreign key(shop,service) references agenda.service(shop,id)
);
create table if not exists agenda.receipt(
 id uuid primary key default gen_random_uuid(),shop text not null references agenda.shop,visit uuid,
 method text not null,amount int not null check(amount>0),reference text, intent text unique, refund_id text unique, session_id text unique,
 status text not null default 'paid',created timestamptz not null default now(),
 foreign key(shop,visit) references agenda.visit(shop,id)
);
create unique index if not exists agenda_open_payment on agenda.receipt(visit) where status='open';
create table if not exists agenda.outbox(
 id bigint generated always as identity primary key, shop text not null references agenda.shop, visit uuid,
 recipient uuid,channel text not null,destination text not null,body text not null,at_time timestamptz not null,
 dedup text not null unique,attempts int not null default 0,sent timestamptz,lease timestamptz,
 foreign key(shop,visit) references agenda.visit(shop,id)
);
-- Serialize cutover against legacy writers. Never change past bookings.
create or replace function agenda.guard_legacy() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.status in ('confirmed','pending') and new.date >= (now() at time zone 'America/Puerto_Rico')::date then
 perform pg_advisory_xact_lock(hashtextextended(new.listing_id, 37));
 if exists(select 1 from agenda.shop where id=new.listing_id and enabled) then
 raise exception 'Use Booking Pro';
 end if;
 end if;
 return new;
end $$;
drop trigger if exists agenda_legacy on public.bookings;
create trigger agenda_legacy before insert or update of date,status,time,listing_id on public.bookings
for each row execute function agenda.guard_legacy();
-- Guard concurrent overlapping work including recurring appointments and breaks.
create or replace function agenda.guard_visit() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if new.state in ('hold','confirmed','block') then
 perform pg_advisory_xact_lock(hashtextextended(new.shop,37));
 if exists(select 1 from agenda.visit where shop=new.shop and staff=new.staff and id<>new.id and state in ('hold','confirmed','block') and busy && new.busy)
 then raise exception 'Horario ocupado' using errcode='23P01'; end if;
 end if;
 return new;
end $$;
drop trigger if exists agenda_conflicts on agenda.visit;
create trigger agenda_conflicts before insert or update of busy,state,staff on agenda.visit for each row execute function agenda.guard_visit();

-- Recurring benefits are issued only after a signed invoice and Checkout verification.
create table if not exists agenda.plan(
 id uuid primary key default gen_random_uuid(),shop text not null,service uuid not null,
 amount int not null check(amount between 50 and 99999999),
 units int not null check(units between 1 and 100), active boolean not null default true,
 foreign key (shop,service) references agenda.service(shop,id),unique(shop,id)
);
create table if not exists agenda.enrollment(
 id uuid primary key,shop text not null,plan uuid not null,customer uuid not null,email text not null,
 merchant text not null,session_id text unique not null,subscription text unique,
 state text not null default 'pending' check(state in ('pending','active','ending','ended','expired','late')),
 accepted timestamptz not null default now(), foreign key(shop,plan) references agenda.plan(shop,id)
);
create unique index if not exists one_enrollment on agenda.enrollment(customer,plan) where state not in ('ended','expired');
create table if not exists agenda.billing_cycle(
 invoice text primary key,enrollment uuid not null references agenda.enrollment,
 starts timestamptz not null,ends timestamptz not null,credit text unique not null references agenda.credit,
 check(ends>starts),unique(enrollment,starts)
);
alter table agenda.visit add column if not exists member_invoice text references agenda.billing_cycle(invoice);

create table if not exists agenda.merchant(
 owner_id uuid not null, live boolean not null, account text unique not null,
 primary key(owner_id,live)
);
create index if not exists agenda_due on agenda.outbox(at_time) where sent is null;
