-- Read-only snapshot; the existing credit and redemption tables remain the source of truth.
create or replace function public.pichea_reward_progress_v2(p_user uuid)
returns jsonb language sql stable set search_path=pg_catalog,public as $$
  select jsonb_build_object(
    'visits', (select count(*) from public.reward_credits where user_id=p_user),
    'spent', (select coalesce(sum(cost),0) from public.reward_redemptions where user_id=p_user),
    'used', (select count(*) from public.reward_redemptions where user_id=p_user and state='used')
  )
$$;
revoke all on function public.pichea_reward_progress_v2(uuid) from public, anon, authenticated;
grant execute on function public.pichea_reward_progress_v2(uuid) to service_role;