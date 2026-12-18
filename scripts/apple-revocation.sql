begin;

-- Deliberately no auth.users FK: retry must survive deletion of the app account.
create table if not exists public.apple_revocation_tokens (
 user_id uuid primary key,
 token_ciphertext text,
 state text not null default 'active' check (state in ('active','pending','revoked')),
 updated_at timestamptz not null default now(),
 check ((state='revoked' and token_ciphertext is null) or (state<>'revoked' and token_ciphertext is not null))
);
alter table public.apple_revocation_tokens enable row level security;
revoke all on public.apple_revocation_tokens from public, anon, authenticated;
grant select, insert, update, delete on public.apple_revocation_tokens to service_role;

create or replace function public.pichea_store_apple_revocation(p_user uuid,p_token text)
returns boolean language plpgsql security invoker set search_path = pg_catalog as $$
begin
 insert into public.apple_revocation_tokens(user_id,token_ciphertext)
 values(p_user,p_token)
 on conflict(user_id) do update set token_ciphertext=excluded.token_ciphertext,updated_at=now()
 where apple_revocation_tokens.state='active';
 return found;
end;
$$;
revoke all on function public.pichea_store_apple_revocation(uuid,text) from public,anon,authenticated;
grant execute on function public.pichea_store_apple_revocation(uuid,text) to service_role;

commit;
