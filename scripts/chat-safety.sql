begin;
create table if not exists public.chat_blocks (
 blocker_id uuid not null references auth.users(id) on delete cascade,
 blocked_id uuid not null references auth.users(id) on delete cascade,
 primary key (blocker_id,blocked_id),
 check (blocker_id <> blocked_id)
);
alter table public.chat_blocks enable row level security;
revoke all on public.chat_blocks from public, anon, authenticated;

create or replace function public.pichea_chat_safety(p_thread uuid,p_actor uuid,p_action text)
returns text language plpgsql security definer set search_path = pg_catalog as $$
declare peer uuid;
begin
 select case when customer_id=p_actor then owner_id else customer_id end into peer
 from public.conversations where id=p_thread and p_actor in (customer_id,owner_id);
 if peer is null or peer=p_actor then return 'unavailable'; end if;
 if p_action in ('block','unblock') then
  perform pg_advisory_xact_lock(hashtextextended(least(p_actor,peer)::text||':'||greatest(p_actor,peer)::text,0));
  if p_action='block' then insert into public.chat_blocks values(p_actor,peer) on conflict do nothing;
  else delete from public.chat_blocks where blocker_id=p_actor and blocked_id=peer; end if;
 elsif p_action is distinct from 'status' then return 'unavailable'; end if;
 if exists(select 1 from public.chat_blocks where blocker_id=p_actor and blocked_id=peer) then return 'blocked-by-you'; end if;
 if exists(select 1 from public.chat_blocks where blocked_id=p_actor and blocker_id=peer) then return 'unavailable'; end if;
 return 'open';
end;
$$;
revoke all on function public.pichea_chat_safety(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.pichea_chat_safety(uuid,uuid,text) to service_role;

create or replace function public.pichea_chat_message_guard()
returns trigger language plpgsql security definer set search_path = pg_catalog as $$
declare peer uuid;
begin
 select case when customer_id=new.sender_id then owner_id else customer_id end into peer
 from public.conversations where id=new.conversation_id and new.sender_id in (customer_id,owner_id);
 if peer is null or peer=new.sender_id then raise exception using errcode='P0001', message='Chat no disponible'; end if;
 perform pg_advisory_xact_lock(hashtextextended(least(new.sender_id,peer)::text||':'||greatest(new.sender_id,peer)::text,0));
 if exists(select 1 from public.chat_blocks where (blocker_id,blocked_id) in ((new.sender_id,peer),(peer,new.sender_id)))
 then raise exception using errcode='P0001', message='Chat no disponible'; end if;
 return new;
end;
$$;
revoke all on function public.pichea_chat_message_guard() from public, anon, authenticated;
drop trigger if exists pichea_chat_message_guard on public.messages;
create trigger pichea_chat_message_guard before insert on public.messages
for each row execute function public.pichea_chat_message_guard();
create unique index if not exists pichea_chat_report_open_unique
on public.reports(ref,user_id) where kind='chat-message' and status='open';
commit;
