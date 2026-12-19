-- Notificaciones push: un registro por teléfono o navegador de cada usuario.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('web', 'fcm', 'apns')),
  endpoint text not null unique,          -- web: endpoint del navegador; fcm/apns: token del teléfono
  keys jsonb,                              -- web: { p256dh, auth }
  platform text,                           -- web, android, ios
  user_agent text,
  created_at timestamptz not null default now(),
  last_ok timestamptz
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
-- Device identifiers and push keys are accessible only through authenticated server handlers.
revoke all on table public.push_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on table public.push_subscriptions to service_role;
notify pgrst, 'reload schema';
