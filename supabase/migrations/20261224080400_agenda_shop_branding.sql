alter table agenda.shop
  add column if not exists branding jsonb not null default '{}'::jsonb
  check (jsonb_typeof(branding) = 'object');
