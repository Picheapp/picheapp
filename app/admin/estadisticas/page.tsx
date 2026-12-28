import ZohoFrame from '@/components/panel/ZohoFrame';
import PanelShortcuts from '@/components/PanelShortcuts';
import Link from 'next/link';
import Icon, { type IconName } from '@/components/Icon';
import { DashHero, DTabs, Notice, Sec } from '@/components/Dash';
import { BigStats, DayChart, HBars, PeriodTabs } from '@/components/Charts';
import { db, getSettings, money, requireAdmin } from '@/lib/auth';
import { categories } from '@/lib/data';
import { daysBack, prDay, siteStats, statsReady } from '@/lib/stats';
import { activateV3 } from '@/app/actions/v3';
import { ADMIN_V3_TABS } from './tabs';
import FixedPeriodTotals from './fixed-period-totals';
import { puertoRicoPeriods, type FixedStatsTotals } from '@/lib/admin/stats-periods';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Estadísticas — Admin Pichea' };

const KIND_LABEL: Record<string, string> = {
  'plan:pro': 'Plan Pro',
  'plan:premium': 'Plan Premium',
  ad: 'Anuncios',
  ticket: 'Boletos',
  order: 'Pedidos de tiendas',
  boost: 'Clasificados destacados',
};

export default async function AdminStats({ searchParams }: { searchParams: Promise<{ dias?: string; ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const days = [7, 30, 90].includes(Number(sp.dias)) ? Number(sp.dias) : 30;
  const se = await requireAdmin('/admin/estadisticas');
  const c = db();
  const clock = new Date();
  const now=clock.toISOString();
  const {today,week}=puertoRicoPeriods(clock);
  const exactCount = async (table:'profiles'|'listings'|'pichea_events',from?:string) => {
    if (!c) return null;
    let q=c.from(table).select('id',{count:'exact',head:true}).lte('created_at',now);
    if (table==='pichea_events') q=q.eq('kind','visit');
    if (from) q=q.gte('created_at',from);
    const {count,error}=await q;
    return error ? null : count;
  };
  const totalsPromise = Promise.all([today,week,undefined].map(async from => {
    const [visits,accounts,listings]=await Promise.all([
      exactCount('pichea_events',from),exactCount('profiles',from),exactCount('listings',from),
    ]);
    return {visits,accounts,listings};
  }));
  const since = new Date(clock.getTime() - days * 864e5).toISOString();
  const dayList = daysBack(days);
  const ready = await statsReady();
  const st = await siteStats(days);
  const settings = await getSettings();

  const perDay = (rows: { created_at: string }[]) => {
    const m = new Map(dayList.map((d) => [d, 0]));
    for (const r of rows) {
      const d = prDay(r.created_at);
      if (m.has(d)) m.set(d, (m.get(d) || 0) + 1);
    }
    return dayList.map((d) => ({ day: d, label: new Date(d + 'T12:00:00').toLocaleDateString('es-PR', days <= 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' }), value: m.get(d) || 0 }));
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const count = async (t: string, f?: (q: any) => any) => {
    if (!c) return 0;
    const base = c.from(t).select('*', { count: 'exact', head: true });
    const { count: n } = await (f ? f(base) : base);
    return (n as number) || 0;
  };

  const [usersNew, listingsNew, pays, approved, claimed, paid, noPhoto, pendL, pendClaims, pendEv, pendCls, reported, openReports, usersTotal, bookingsC, ordersPaid, ticketsPaid] = await Promise.all([
    c ? c.from('profiles').select('created_at').gte('created_at', since).limit(10000) : Promise.resolve({ data: [] }),
    c ? c.from('listings').select('created_at').gte('created_at', since).limit(10000) : Promise.resolve({ data: [] }),
    c ? c.from('payments').select('kind,amount,status,created_at').eq('status', 'paid').gte('created_at', since).limit(5000) : Promise.resolve({ data: [] }),
    count('listings', (q) => q.eq('status', 'approved')),
    count('listings', (q) => q.eq('status', 'approved').eq('claimed', true)),
    count('listings', (q) => q.neq('plan', 'free').gte('plan_until', now)),
    count('listings', (q) => q.eq('status', 'approved').is('photo_url', null)),
    count('listings', (q) => q.eq('status', 'pending')),
    count('claims', (q) => q.eq('status', 'pending')),
    count('events', (q) => q.eq('status', 'pending')),
    count('classifieds', (q) => q.eq('status', 'pending')),
    count('reviews', (q) => q.eq('status', 'reported')),
    count('reports', (q) => q.eq('status', 'open')),
    count('profiles'),
    c ? c.from('bookings').select('amount').eq('status', 'confirmed').gte('created_at', since).limit(10000) : Promise.resolve({ data: [] }),
    c ? c.from('orders').select('total').eq('paid', true).gte('created_at', since).limit(10000) : Promise.resolve({ data: [] }),
    c ? c.from('tickets').select('amount').in('status', ['paid', 'used']).gte('created_at', since).limit(10000) : Promise.resolve({ data: [] }),
  ]);

  const [todayTotals,weekTotals,allTotals]=await totalsPromise;
  const fixedTotals:FixedStatsTotals={today:todayTotals,week:weekTotals,all:allTotals};

  const payRows = (pays.data as { kind: string; amount: number }[]) || [];
  const byKind = new Map<string, number>();
  for (const p of payRows) byKind.set(p.kind, (byKind.get(p.kind) || 0) + Number(p.amount || 0));
  const income = payRows.reduce((n, p) => n + Number(p.amount || 0), 0);
  const pct = Number(settings.commission_pct) || 0;
  const salesBase =
    ((bookingsC.data as { amount: number | null }[]) || []).reduce((n, x) => n + Number(x.amount || 0), 0) +
    ((ordersPaid.data as { total: number }[]) || []).reduce((n, x) => n + Number(x.total || 0), 0) +
    ((ticketsPaid.data as { amount: number }[]) || []).reduce((n, x) => n + Number(x.amount || 0), 0);
  const commission = Math.round(salesBase * pct) / 100;

  // Negocios más vistos y categorías con más movimiento.
  let topNames: Record<string, { name: string; category: string; town: string; views: number }> = {};
  if (c) {
    const viewed = Object.keys(st.viewsByListing).slice(0, 900);
    if (st.ready && viewed.length) {
      const { data } = await c.from('listings').select('id,name,category,town,views').in('id', viewed);
      topNames = Object.fromEntries(((data as { id: string; name: string; category: string; town: string; views: number }[]) || []).map((l) => [l.id, l]));
    } else {
      const { data } = await c.from('listings').select('id,name,category,town,views').eq('status', 'approved').order('views', { ascending: false }).limit(10);
      topNames = Object.fromEntries(((data as { id: string; name: string; category: string; town: string; views: number }[]) || []).map((l) => [l.id, l]));
    }
  }
  const top = st.ready && st.topListings.length ? st.topListings.map((t) => ({ id: t.id, n: t.n })) : Object.values(topNames).map((l) => ({ id: Object.keys(topNames).find((k) => topNames[k] === l)!, n: l.views }));
  const catMap = new Map<string, number>();
  for (const [id, n] of Object.entries(st.viewsByListing)) {
    const cat = topNames[id]?.category;
    if (cat) catMap.set(cat, (catMap.get(cat) || 0) + n);
  }
  const catRows = [...catMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const catLabel = (slug: string) => categories.find((x) => x.slug === slug)?.label || slug;

  const alerts = [
    { label: 'Negocios por aprobar', n: pendL, href: '/admin?tab=negocios&status=pending' },
    { label: 'Reclamos de negocios', n: pendClaims, href: '/admin?tab=reclamos' },
    { label: 'Eventos por aprobar', n: pendEv, href: '/admin?tab=eventos' },
    { label: 'Clasificados por aprobar', n: pendCls, href: '/admin?tab=clasificados' },
    { label: 'Reseñas reportadas', n: reported, href: '/admin?tab=resenas' },
    { label: 'Reportes abiertos', n: openReports, href: '/admin?tab=reportes' },
    { label: 'Negocios publicados sin foto', n: noPhoto, href: '/admin?tab=negocios&status=approved' },
  ];

  return (
    <>
      <DashHero title="Administración" subtitle="Crecimiento, dinero y actividad de Pichea" s={se} active="/admin" back="/admin" />
      <DTabs base="/admin" tab="estadisticas" tabs={ADMIN_V3_TABS} desktopOnly />
      <ZohoFrame base="/admin" tab="estadisticas" tabs={ADMIN_V3_TABS} subtitle="Crecimiento, dinero y actividad de Pichea">
      {sp.ok && <Notice>Listo: estadísticas, Pichea TV y noticias activadas.</Notice>}
      {sp.error && <Notice kind="err">No se pudo activar: {sp.error}</Notice>}

      {!ready && (
        <Sec>
          <div className="panel">
            <h3>Activa las estadísticas, Pichea TV y las noticias</h3>
            <p className="sub">
              Esto crea 3 tablas nuevas en la base de datos: las visitas y toques por día, los videos de Pichea TV y las noticias del blog. No borra ni cambia nada de lo que ya existe. Mientras no lo actives, ves los totales de siempre.
            </p>
            <form action={activateV3}>
              <input type="hidden" name="back" value="/admin/estadisticas" />
              <button className="cta" type="submit" style={{ height: 46, fontSize: 15 }}>
                Activar
              </button>
            </form>
          </div>
        </Sec>
      )}

      <Sec>
        <PeriodTabs base="/admin/estadisticas" days={days} />
        <BigStats
          items={[
            { label: 'Usuarios nuevos', value: ((usersNew.data as unknown[]) || []).length.toLocaleString('es-PR'), hint: `${usersTotal.toLocaleString('es-PR')} en total` },
            { label: 'Negocios nuevos', value: ((listingsNew.data as unknown[]) || []).length.toLocaleString('es-PR'), hint: `${approved.toLocaleString('es-PR')} publicados` },
            { label: 'Ingresos de Pichea', value: money(income), hint: `+ ${money(commission)} en comisiones (${pct}%)` },
            { label: 'Visitantes', value: st.visitors.toLocaleString('es-PR'), hint: st.ready ? `${st.returning.toLocaleString('es-PR')} regresaron otro día` : 'Se cuentan al activar' },
          ]}
        />
      </Sec>

      <Sec title="Totales por periodo"><FixedPeriodTotals totals={fixedTotals} /></Sec>

      <Sec title="Qué revisar">
        <nav className="stats-report-tiles" aria-label="Informes de estadísticas">
          {[
            { href: '/admin/estadisticas/demanda', title: 'Búsquedas sin resolver', icon:'search', tone:'blue', note: 'Demanda por municipio y categoría' },
            { href: '/admin/estadisticas/resultados', title: 'Resultados y retención', icon:'route', tone:'violet', note: 'Confirmaciones, canjes y anuncios' },
            { href: '/admin/estadisticas/operaciones', title: 'Operaciones', icon:'check', tone:'amber', note: 'Pendientes y antigüedad por cola' },
            { href: '/admin/estadisticas/directorio', title: 'Salud del directorio', icon:'grid', tone:'mint', note: 'Fichas publicadas y qué les falta' },
            { href: '/admin/estadisticas/demanda?vista=origen', title: 'De dónde llegan', icon:'globe', tone:'sky', note: 'Canales y campañas etiquetadas' },
          ].map(r => <Link key={r.href} href={r.href} data-tone={r.tone} prefetch={false}><span className="stats-report-icon" aria-hidden="true"><Icon name={r.icon as IconName} size={20} /></span><strong>{r.title}</strong><span>{r.note}</span></Link>)}
        </nav>
      </Sec>

      <Sec title="Crecimiento">
        <div className="st-two">
          <DayChart data={perDay((usersNew.data as { created_at: string }[]) || [])} title="Usuarios nuevos" unit="usuarios" />
          <DayChart data={perDay((listingsNew.data as { created_at: string }[]) || [])} title="Negocios nuevos" unit="negocios" tone="ink" />
        </div>
        {st.ready && <DayChart data={st.visitsByDay} title="Visitas al sitio (una por sesión)" unit="visitas" />}
      </Sec>

      <Sec title="Dinero" right={<Link href="/admin?tab=pagos">Pagos</Link>}>
        <table className="st-table">
          <thead>
            <tr>
              <th>Fuente</th>
              <th className="n">En {days} días</th>
            </tr>
          </thead>
          <tbody>
            {[...byKind.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([k, v]) => (
                <tr key={k}>
                  <td>{KIND_LABEL[k] || k}</td>
                  <td className="n">{money(v)}</td>
                </tr>
              ))}
            {byKind.size === 0 && (
              <tr>
                <td colSpan={2} className="sub">
                  No hubo pagos en línea en este periodo.
                </td>
              </tr>
            )}
            <tr>
              <td>
                Comisión estimada ({pct}% de {money(salesBase)} en reservas, pedidos y boletos)
              </td>
              <td className="n">{money(commission)}</td>
            </tr>
          </tbody>
        </table>
      </Sec>

      <Sec title="Negocios">
        <BigStats
          items={[
            { label: 'Publicados', value: approved.toLocaleString('es-PR') },
            { label: 'Reclamados por su dueño', value: claimed.toLocaleString('es-PR'), hint: approved ? `${Math.round((claimed / approved) * 100)}% del total` : undefined },
            { label: 'Con plan de pago', value: paid.toLocaleString('es-PR'), hint: `Pro ${money(settings.plan_pro_price)} · Premium ${money(settings.plan_premium_price)}` },
            { label: 'Sin foto', value: noPhoto.toLocaleString('es-PR'), hint: 'No salen en el inicio' },
          ]}
        />
        <p className="st-note" style={{ margin: '6px 0' }}>
          {st.ready ? `Más vistos en ${days} días` : 'Más vistos (total de siempre)'}
        </p>
        <HBars
          items={top
            .filter((t) => topNames[t.id])
            .map((t) => ({ label: <Link href={`/negocio/${t.id}`}>{topNames[t.id].name}</Link>, n: t.n }))}
          empty="Todavía no hay visitas."
        />
      </Sec>

      <Sec title="Dónde hay movimiento">
        <div className="st-two">
          <div>
            <p className="st-note" style={{ margin: '0 0 6px' }}>
              Pueblos (visitas y búsquedas)
            </p>
            <HBars items={st.towns.map((t) => ({ label: <span style={{ textTransform: 'capitalize' }}>{t.key}</span>, n: t.n }))} empty={st.ready ? 'Todavía no hay datos.' : 'Se cuenta al activar.'} />
          </div>
          <div>
            <p className="st-note" style={{ margin: '0 0 6px' }}>
              Categorías (visitas)
            </p>
            <HBars items={catRows.map(([k, n]) => ({ label: catLabel(k), n }))} empty={st.ready ? 'Todavía no hay datos.' : 'Se cuenta al activar.'} />
          </div>
        </div>
        <p className="st-note" style={{ margin: '10px 0 6px' }}>
          Lo que más buscan ({st.searches.toLocaleString('es-PR')} búsquedas)
        </p>
        <HBars items={st.topQueries.map((q) => ({ label: `“${q.key}”`, n: q.n }))} empty={st.ready ? 'Todavía no hay búsquedas.' : 'Se cuenta al activar.'} />
      </Sec>

      <Sec title="Alertas" last>
        <div className="list">
          {alerts.map((a) => (
            <Link key={a.label} href={a.href} className="st-alert">
              {a.label}
              <em className={a.n ? '' : 'ok'}>{a.n}</em>
            </Link>
          ))}
          <a className="st-alert" href="https://vercel.com/pichea-apps-projects/pichea-app/logs?level=error" target="_blank" rel="noopener">
            Errores del sitio (Vercel)
            <em className="ok">Ver</em>
          </a>
        </div>
      </Sec>
      </ZohoFrame>
      <PanelShortcuts base="/admin" tab="estadisticas" tabs={ADMIN_V3_TABS} />
    </>
  );
}
