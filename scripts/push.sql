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
drop policy if exists push_own_select on public.push_subscriptions;
create policy push_own_select on public.push_subscriptions for select using (auth.uid() = user_id);
drop policy if exists push_own_delete on public.push_subscriptions;
create policy push_own_delete on public.push_subscriptions for delete using (auth.uid() = user_id);
-- Insertar y enviar se hace desde el servidor con la llave de servicio.

-- Envíos masivos desde el admin (historial).
create table if not exists public.push_broadcasts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  href text,
  audience text not null default 'all',
  sent integer not null default 0,
  failed integer not null default 0,
  created_by text,
  created_at timestamptz not null default now()
);
alter table public.push_broadcasts enable row level security;
