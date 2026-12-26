// Tablas del servicio en campo (FSM). Solo crean cosas nuevas (if not exists): no borran ni cambian datos.
// Se crean solas la primera vez que un proveedor abre /panel/servicio.

export const FSM_SCHEMA = `
  create table if not exists public.service_jobs (
    id uuid primary key default gen_random_uuid(),
    listing_id text not null references public.listings(id) on delete cascade,
    number int not null default 0,
    title text not null,
    description text not null default '',
    status text not null default 'new',
    priority text not null default 'normal',
    customer_name text not null default '',
    customer_phone text,
    customer_email text,
    address text not null default '',
    town text not null default '',
    lat double precision,
    lng double precision,
    scheduled_at timestamptz,
    duration_min int not null default 60,
    assigned_email text,
    quote_items jsonb not null default '[]'::jsonb,
    quote_tax_pct numeric not null default 11.5,
    quote_total numeric,
    quote_status text not null default 'none',
    invoice_id uuid references public.invoices(id) on delete set null,
    booking_id uuid,
    created_by uuid,
    started_at timestamptz,
    done_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  do $$ begin
    if not exists (select 1 from pg_constraint where conname = 'service_jobs_status_chk') then
      alter table public.service_jobs add constraint service_jobs_status_chk check (status in ('new','scheduled','en_route','in_progress','done','cancelled'));
    end if;
    if not exists (select 1 from pg_constraint where conname = 'service_jobs_quote_chk') then
      alter table public.service_jobs add constraint service_jobs_quote_chk check (quote_status in ('none','draft','sent','accepted','rejected'));
    end if;
    if not exists (select 1 from pg_constraint where conname = 'service_jobs_priority_chk') then
      alter table public.service_jobs add constraint service_jobs_priority_chk check (priority in ('normal','urgent'));
    end if;
  end $$;
  create index if not exists service_jobs_listing_idx on public.service_jobs (listing_id, created_at desc);
  create index if not exists service_jobs_schedule_idx on public.service_jobs (listing_id, scheduled_at);
  create unique index if not exists service_jobs_booking_idx on public.service_jobs (booking_id) where booking_id is not null;
  alter table public.service_jobs enable row level security;

  create table if not exists public.service_job_notes (
    id uuid primary key default gen_random_uuid(),
    job_id uuid not null references public.service_jobs(id) on delete cascade,
    kind text not null default 'note',
    body text not null default '',
    photo_url text,
    author_email text,
    created_at timestamptz not null default now()
  );
  create index if not exists service_job_notes_job_idx on public.service_job_notes (job_id, created_at);
  alter table public.service_job_notes enable row level security;
  grant all on public.service_jobs, public.service_job_notes to service_role;
  notify pgrst, 'reload schema';
`;

export async function applyFsmSchema(): Promise<string | null> {
  const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || process.env.DATABASE_URL || '';
  if (!url) return 'No hay conexión a la base de datos (POSTGRES_URL).';
  const { default: postgres } = await import('postgres');
  const clean = url.replace(/[?&]sslmode=[^&]*/g, '').replace(/[?&]supa=[^&]*/g, '');
  const sql = postgres(clean, { ssl: 'require', max: 1, prepare: false, connect_timeout: 20 });
  try {
    await sql.unsafe(FSM_SCHEMA);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  } finally {
    await sql.end({ timeout: 2 }).catch(() => {});
  }
}
