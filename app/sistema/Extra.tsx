import Link from 'next/link';
import { ActBtn, Bars, Chip, Empty, Kpis, Sec } from '@/components/Dash';
import { db, fdate, money, ROLE_LABEL, type Profile } from '@/lib/auth';
import { hasStripe, hasStripeWebhook } from '@/lib/stripe';
import { claveGoogle } from '@/lib/importer/google';
import { adminUser } from '@/app/actions/more';
import { bulkApprove, saveBrand } from '@/app/actions/sys';

type C = NonNullable<ReturnType<typeof db>>;
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function Row({ k, ok, note, href }: { k: string; ok: boolean; note: string; href?: string }) {
  return (
    <div className="health">
      <span>
        {k}
        <br />
        <small className="sub">
          {note}
          {href && !ok ? (
            <>
              {' '}
              ·{' '}
              <a href={href} target="_blank" rel="noopener" style={{ color: 'var(--red)', fontWeight: 700 }}>
                Activar
              </a>
            </>
          ) : null}
        </small>
      </span>
      <b className={ok ? 'ok' : 'bad'}>{ok ? '● Activo' : '● Falta'}</b>
    </div>
  );
}

/* 1. Llaves y conexiones */
export function Conexiones() {
  const items = [
    { k: 'Pichea AI (Vercel AI Gateway)', ok: Boolean(process.env.VERCEL || process.env.AI_GATEWAY_API_KEY), note: 'Chat, búsqueda con IA, resúmenes e importer. Necesita una tarjeta en Vercel para usar el crédito gratis.', href: 'https://vercel.com/pichea-apps-projects/~/ai-gateway' },
    { k: 'Google Places', ok: Boolean(claveGoogle()), note: 'Importer con Google y reseñas de Google. Variable GOOGLE_PLACES_API_KEY.', href: 'https://console.cloud.google.com/google/maps-apis/credentials' },
    { k: 'Stripe (tarjetas y split de pagos)', ok: hasStripe(), note: 'Variable STRIPE_SECRET_KEY.', href: 'https://dashboard.stripe.com/apikeys' },
    { k: 'Stripe (webhook)', ok: hasStripeWebhook(), note: 'Variable STRIPE_WEBHOOK_SECRET; endpoint /api/stripe/webhook.', href: 'https://dashboard.stripe.com/webhooks' },
    { k: 'Email (Resend)', ok: Boolean(process.env.RESEND_API_KEY), note: 'Alertas y recibos por email. Variable RESEND_API_KEY.', href: 'https://resend.com/api-keys' },
    { k: 'SMS / WhatsApp (Sent o Twilio)', ok: Boolean(process.env.SENT_API_KEY || process.env.TWILIO_AUTH_TOKEN), note: 'Alertas por texto y código por teléfono. Variable SENT_API_KEY o TWILIO_*.', href: 'https://sent.dm' },
    { k: 'Base de datos (Supabase)', ok: Boolean(db()), note: 'Conectada vía Vercel Marketplace.' },
    { k: 'Admins del sistema (ADMIN_EMAILS)', ok: Boolean(process.env.ADMIN_EMAILS), note: process.env.ADMIN_EMAILS || 'Falta' },
  ];
  return (
    <Sec title="Llaves y conexiones" last>
      <div className="panel" style={{ padding: '4px 18px' }}>
        {items.map((x) => (
          <Row key={x.k} {...x} />
        ))}
      </div>
      <p className="sub">Las llaves se ponen en Vercel → pichea-app → Settings → Environment Variables. Después de añadir una, se hace un deploy nuevo.</p>
    </Sec>
  );
}

/* 2. Dinero de la plataforma */
export async function Dinero({ c, commission }: { c: C; commission: number }) {
  const since = new Date(new Date().getFullYear(), new Date().getMonth() - 5, 1).toISOString();
  const [p, o, t] = await Promise.all([
    c.from('payments').select('kind,amount,created_at').eq('status', 'paid').gte('created_at', since),
    c.from('orders').select('total,created_at,status').neq('status', 'cancelled').gte('created_at', since),
    c.from('tickets').select('amount,created_at,status').eq('status', 'paid').gte('created_at', since),
  ]);
  const pays = (p.data as { kind: string; amount: number; created_at: string }[]) || [];
  const own = pays.filter((x) => x.kind.startsWith('plan:') || x.kind === 'ad' || x.kind === 'boost');
  const gmv = [...((o.data as { total: number; created_at: string }[]) || []).map((x) => ({ a: Number(x.total), d: x.created_at })), ...((t.data as { amount: number; created_at: string }[]) || []).map((x) => ({ a: Number(x.amount), d: x.created_at }))];
  const ym = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1));
  const income = (m: Date) => own.filter((x) => ym(new Date(x.created_at)) === ym(m)).reduce((n, x) => n + Number(x.amount), 0) + (gmv.filter((x) => ym(new Date(x.d)) === ym(m)).reduce((n, x) => n + x.a, 0) * commission) / 100;
  const by = (pref: string) => own.filter((x) => x.kind.startsWith(pref)).reduce((n, x) => n + Number(x.amount), 0);
  const gmvTotal = gmv.reduce((n, x) => n + x.a, 0);
  return (
    <>
      <Sec>
        <Kpis
          items={[
            { label: 'Este mes', value: money(income(now)), color: '#1E6B3E' },
            { label: 'Planes', value: money(by('plan:')) },
            { label: 'Anuncios', value: money(by('ad')) },
            { label: 'Destacar clasificados', value: money(by('boost')) },
            { label: 'Ventas de negocios (GMV)', value: money(gmvTotal) },
            { label: `Comisión ${commission}%`, value: money((gmvTotal * commission) / 100) },
          ]}
        />
      </Sec>
      <Sec title="Ingresos de Pichea, últimos 6 meses" last>
        <Bars data={months.map((m) => ({ label: MES[m.getMonth()], value: Math.round(income(m)) }))} />
        <p className="sub">Incluye planes, anuncios y destacados pagados, más la comisión estimada sobre pedidos y boletos.</p>
      </Sec>
    </>
  );
}

/* 3. Moderación en un solo sitio */
export async function Moderacion({ c }: { c: C }) {
  const q = (t: string, col: string, val: string) => c.from(t).select('*', { count: 'exact', head: true }).eq(col, val);
  const [l, cl, ev, ads, cls, rv, imp, rep] = await Promise.all([
    q('listings', 'status', 'pending'),
    q('claims', 'status', 'pending'),
    q('events', 'status', 'pending'),
    q('ad_campaigns', 'status', 'pending'),
    q('classifieds', 'status', 'pending'),
    q('reviews', 'status', 'reported'),
    q('import_candidates', 'estado', 'pendiente'),
    q('reports', 'status', 'open'),
  ]);
  const rows: [string, number, string, string | null][] = [
    ['Negocios nuevos', l.count || 0, '/admin?tab=negocios', 'listings'],
    ['Reclamos de negocio', cl.count || 0, '/admin?tab=reclamos', null],
    ['Eventos', ev.count || 0, '/admin?tab=eventos', 'events'],
    ['Anuncios', ads.count || 0, '/admin?tab=anuncios', 'ads'],
    ['Clasificados', cls.count || 0, '/admin?tab=clasificados', 'classifieds'],
    ['Reseñas reportadas', rv.count || 0, '/admin?tab=resenas', null],
    ['Reportes abiertos', rep.count || 0, '/admin?tab=reportes', null],
    ['Importer: pendientes', imp.count || 0, '/admin/importer', null],
  ];
  return (
    <Sec title="Todo lo que espera por ti" last>
      <div className="dlist">
        {rows.map(([label, n, href, bulk]) => (
          <div key={label} className="drow">
            <div style={{ flex: 1 }}>
              <b>{label}</b>
              <div className="sub">{n ? `${n} pendiente(s)` : 'Al día'}</div>
            </div>
            {n > 0 && bulk && <ActBtn action={bulkApprove} fields={{ what: bulk }} label={`Aprobar ${n}`} kind="green" />}
            <Link href={href} className="btn-s ghost">
              Revisar
            </Link>
          </div>
        ))}
      </div>
    </Sec>
  );
}

/* 4. Salud del sitio (se añade al Estado) */
export async function SaludExtra({ c }: { c: C }) {
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);
  const NEW = ['stories', 'invoices', 'orders', 'ad_campaigns', 'resources', 'products', 'listing_team', 'ticket_types'];
  const [chk, stories, ads, orders] = await Promise.all([
    Promise.all(NEW.map((t) => c.from(t).select('*', { count: 'exact', head: true }))),
    c.from('stories').select('*', { count: 'exact', head: true }).gt('expires_at', nowIso),
    c.from('ad_campaigns').select('*', { count: 'exact', head: true }).eq('status', 'active').gte('ends', today),
    c.from('orders').select('*', { count: 'exact', head: true }).in('status', ['pending', 'confirmed', 'ready']),
  ]);
  const migOk = chk.every((r) => !r.error);
  const sha = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7);
  return (
    <Sec title="Salud del sitio">
      <div className="panel" style={{ padding: '4px 18px' }}>
        <Row k="Último deploy" ok note={sha ? `${sha} · ${(process.env.VERCEL_GIT_COMMIT_MESSAGE || '').split('\n')[0].slice(0, 90)}` : 'Local'} />
        <Row k="Migraciones de la base de datos" ok={migOk} note={migOk ? 'Todas las tablas nuevas existen' : 'Faltan tablas: el próximo deploy las crea'} />
        <Row k="Errores recientes" ok note="Se ven en Vercel → Logs" href="https://vercel.com/pichea-apps-projects/pichea-app/logs" />
      </div>
      <Kpis
        items={[
          { label: 'Historias activas', value: stories.count || 0 },
          { label: 'Anuncios activos', value: ads.count || 0 },
          { label: 'Pedidos abiertos', value: orders.count || 0 },
        ]}
      />
    </Sec>
  );
}

/* 5. Usuarios: buscar, suspender y ayudar en su panel */
export async function Usuarios({ c, q }: { c: C; q?: string }) {
  let query = c.from('profiles').select('*');
  if (q) query = query.or(`email.ilike.%${q.replace(/[%,()]/g, ' ')}%,full_name.ilike.%${q.replace(/[%,()]/g, ' ')}%`);
  const { data } = await query.order('created_at', { ascending: false }).limit(q ? 50 : 25);
  const users = (data as Profile[]) || [];
  const ids = users.map((u) => u.id);
  const emails = users.map((u) => (u.email || '').toLowerCase()).filter(Boolean);
  const [own, team] = await Promise.all([
    ids.length ? c.from('listings').select('id,name,owner_id').in('owner_id', ids) : Promise.resolve({ data: [] }),
    emails.length ? c.from('listing_team').select('listing_id,email,listings(name)').in('email', emails) : Promise.resolve({ data: [] }),
  ]);
  const ownL = (own.data as { id: string; name: string; owner_id: string }[]) || [];
  const teamL = (team.data as unknown as { listing_id: string; email: string; listings: { name: string } | null }[]) || [];
  return (
    <Sec title="Usuarios" last>
      <form className="inline-form" action="/sistema">
        <input type="hidden" name="tab" value="usuarios" />
        <input name="q" defaultValue={q} placeholder="Buscar por email o nombre" />
        <button className="btn-s" type="submit">
          Buscar
        </button>
      </form>
      {users.length === 0 ? (
        <Empty>No hay usuarios con esa búsqueda.</Empty>
      ) : (
        <div className="list">
          {users.map((u) => {
            const biz = [...ownL.filter((l) => l.owner_id === u.id).map((l) => ({ id: l.id, name: l.name, role: 'dueño' })), ...teamL.filter((t) => t.email === (u.email || '').toLowerCase()).map((t) => ({ id: t.listing_id, name: t.listings?.name || t.listing_id, role: 'equipo' }))];
            return (
              <div key={u.id} className="drow">
                <div className="top">
                  <span className="t">{u.full_name || u.email}</span>
                  {u.banned ? <Chip status="cancelled" label="Suspendido" /> : <Chip status="confirmed" label={ROLE_LABEL[u.role]} />}
                </div>
                <span className="m">
                  {u.email} · desde {fdate(u.created_at)} · {u.points} pts
                </span>
                {biz.length > 0 && (
                  <div className="acts">
                    {biz.map((b) => (
                      <Link key={b.id + b.role} href={`/panel/pagina?id=${b.id}`} className="btn-s ghost">
                        {b.name} ({b.role}) → panel
                      </Link>
                    ))}
                  </div>
                )}
                <div className="acts">
                  {u.banned ? <ActBtn action={adminUser} fields={{ id: u.id, action: 'unban' }} label="Reactivar" kind="green" /> : <ActBtn action={adminUser} fields={{ id: u.id, action: 'ban' }} label="Suspender" kind="ghost" />}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Sec>
  );
}

/* 6. Marca: textos del inicio sin tocar código */
export function Marca({ st }: { st: Record<string, string> }) {
  return (
    <Sec title="Inicio y marca" last>
      <form action={saveBrand} className="form panel">
        <div className="field">
          <label htmlFor="home_title">Título del inicio</label>
          <input id="home_title" name="home_title" defaultValue={st.home_title} maxLength={80} />
        </div>
        <div className="field">
          <label htmlFor="home_lead">Texto debajo del título</label>
          <input id="home_lead" name="home_lead" defaultValue={st.home_lead} maxLength={160} />
        </div>
        <div className="field">
          <label htmlFor="home_search">Texto del buscador</label>
          <input id="home_search" name="home_search" defaultValue={st.home_search} maxLength={80} />
        </div>
        <div className="field">
          <label htmlFor="banner">Aviso arriba en toda la app (vacío = sin aviso)</label>
          <input id="banner" name="banner" defaultValue={st.banner} maxLength={200} />
        </div>
        <button className="cta" type="submit">
          Guardar
        </button>
      </form>
    </Sec>
  );
}

/* 7. Respaldo en CSV */
export function Respaldo() {
  const T: [string, string][] = [
    ['listings', 'Negocios'],
    ['profiles', 'Usuarios'],
    ['bookings', 'Reservas'],
    ['reviews', 'Reseñas'],
    ['orders', 'Pedidos'],
    ['invoices', 'Facturas'],
    ['payments', 'Pagos'],
    ['events', 'Eventos'],
    ['tickets', 'Boletos'],
    ['classifieds', 'Clasificados'],
  ];
  return (
    <Sec title="Descargar respaldo (CSV)" last>
      <div className="dlist">
        {T.map(([t, label]) => (
          <div key={t} className="drow">
            <b style={{ flex: 1 }}>{label}</b>
            <a className="btn-s ghost" href={`/api/sys/export?t=${t}`}>
              Descargar CSV
            </a>
          </div>
        ))}
      </div>
      <p className="sub">Hasta 10,000 filas por tabla. Ábrelos en Excel o Google Sheets.</p>
    </Sec>
  );
}

