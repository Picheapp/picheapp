import Link from 'next/link';
import { Sec } from '@/components/Dash';
import { DayChart, HBars, PeriodTabs } from '@/components/Charts';
import { db, money, requireSession } from '@/lib/auth';
import { categories } from '@/lib/data';
import { manageableIds } from '@/lib/team';
import { benchmark, listingStats, pctChange } from '@/lib/stats';
import PanelShell from '../PanelShell';
import { BusinessHint, BusinessMetrics, RegionLinks } from '../BusinessOverview';
import mobileLight from '../business-overview.module.css';
import { acotarPanel, regiones } from '@/lib/panel-regiones';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Estadísticas — Pichea' };

type L = { id: string; name: string; category: string; town: string; plan: string; views: number; clicks: number };
type Money = { cobrado: number; pendiente: number; n: number };
const zero = (): Money => ({ cobrado: 0, pendiente: 0, n: 0 });

export default async function Estadisticas({ searchParams }: { searchParams: Promise<{ dias?: string; negocio?: string; region?: string }> }) {
  const sp = await searchParams;
  const days = [7, 30, 90].includes(Number(sp.dias)) ? Number(sp.dias) : 30;
  const se = await requireSession('/panel/estadisticas');
  const c = db();
  let listings: L[] = [];
  if (c) {
    const { data } = await c.from('listings').select('id,name,category,town,plan,views,clicks').in('id', (await manageableIds(se)).concat('__none__')).order('name');
    listings = (data as L[]) || [];
  }
  const { chosen, region, enRegion, items } = acotarPanel(listings, sp.region, sp.negocio);
  const ids = items.map((l) => l.id);
  const since = new Date(Date.now() - days * 864e5).toISOString();
  const focus = chosen || enRegion[0] || null;

  const [st, bench, sales] = await Promise.all([
    listingStats(ids, days),
    focus ? benchmark(focus.category, focus.town, days) : Promise.resolve(null),
    (async () => {
      const out = { reservas: zero(), pedidos: zero(), boletos: zero(), facturas: zero() };
      if (!c || !ids.length) return out;
      const [b, o, inv, ev] = await Promise.all([
        c.from('bookings').select('amount,status,paid').in('listing_id', ids).gte('created_at', since),
        c.from('orders').select('total,status,paid').in('listing_id', ids).gte('created_at', since),
        c.from('invoices').select('total,status').in('listing_id', ids).gte('created_at', since),
        chosen || region ? c.from('events').select('id').in('listing_id', ids) : c.from('events').select('id').eq('owner_id', se.user.id),
      ]);
      for (const x of (b.data as { amount: number | null; status: string; paid: boolean }[]) || []) {
        if (x.status === 'cancelled') continue;
        out.reservas.n++;
        if (x.paid) out.reservas.cobrado += Number(x.amount || 0);
        else out.reservas.pendiente += Number(x.amount || 0);
      }
      for (const x of (o.data as { total: number; status: string; paid: boolean }[]) || []) {
        if (x.status === 'cancelled') continue;
        out.pedidos.n++;
        if (x.paid) out.pedidos.cobrado += Number(x.total || 0);
        else out.pedidos.pendiente += Number(x.total || 0);
      }
      for (const x of (inv.data as { total: number; status: string }[]) || []) {
        if (x.status === 'void' || x.status === 'draft') continue;
        out.facturas.n++;
        if (x.status === 'paid') out.facturas.cobrado += Number(x.total || 0);
        else out.facturas.pendiente += Number(x.total || 0);
      }
      const evIds = ((ev.data as { id: string }[]) || []).map((e) => e.id);
      if (evIds.length) {
        const { data: tk } = await c.from('tickets').select('amount,status,qty').in('event_id', evIds).gte('created_at', since);
        for (const x of (tk as { amount: number; status: string; qty: number }[]) || []) {
          if (x.status === 'cancelled') continue;
          out.boletos.n += x.qty || 1;
          if (x.status === 'paid' || x.status === 'used') out.boletos.cobrado += Number(x.amount || 0);
          else out.boletos.pendiente += Number(x.amount || 0);
        }
      }
      return out;
    })(),
  ]);

  const rate = st.totalViews ? Math.round((st.totalContacts / st.totalViews) * 100) : 0;
  const cobrado = Object.values(sales).reduce((n, s) => n + s.cobrado, 0);
  const pendiente = Object.values(sales).reduce((n, s) => n + s.pendiente, 0);
  const n = enRegion.length;
  const myAvgViews = chosen ? st.totalViews : n ? st.totalViews / n : 0;
  const myAvgContacts = chosen ? st.totalContacts : n ? st.totalContacts / n : 0;
  const catLabel = focus ? categories.find((x) => x.slug === focus.category)?.label || focus.category : '';
  const fmt = (x: number) => (x >= 10 ? Math.round(x).toLocaleString('es-PR') : x.toFixed(1));

  return (
    <div className={mobileLight.lightPanel} data-pichea-light-mobile><PanelShell se={se} tab="estadisticas" subtitle="Cuánta gente te ve y te contacta en Pichea" empty={listings.length === 0}>
      <Sec>
        <RegionLinks listings={listings} selected={region} days={days} />
        {region && <p className="st-note">Mostrando las fichas de {regiones[region].label}.</p>}
        <div className="row between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <PeriodTabs base="/panel/estadisticas" days={days} extra={{ negocio: chosen?.id, region: region ?? undefined }} />
          {n > 1 && (
            <form action="/panel/estadisticas" className="row gap-8">
              <input type="hidden" name="dias" value={days} />
              {region && <input type="hidden" name="region" value={region} />}
              <select name="negocio" defaultValue={chosen?.id || ''} aria-label="Negocio" style={{ height: 40, borderRadius: 12, border: '1px solid var(--line)', padding: '0 10px', fontWeight: 700 }}>
                <option value="">Todos mis negocios</option>
                {enRegion.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <button className="btn-s" type="submit">
                Ver
              </button>
            </form>
          )}
        </div>
        {!st.ready && (
          <div className="info">
            Las estadísticas por día empiezan a contar cuando el administrador las active. Mientras tanto ves el total de visitas de siempre:{' '}
            <b>{items.reduce((s, l) => s + (l.views || 0), 0).toLocaleString('es-PR')}</b>.
          </div>
        )}
        <BusinessMetrics
          items={[
            { label: 'Visitas a tu perfil', icon: 'search', tone: 'blue', value: st.totalViews.toLocaleString('es-PR'), hint: pctChange(st.totalViews, st.prevViews), good: st.totalViews >= st.prevViews },
            { label: 'Contactos', icon: 'chat', tone: 'violet', value: st.totalContacts.toLocaleString('es-PR'), hint: pctChange(st.totalContacts, st.prevContacts), good: st.totalContacts >= st.prevContacts },
            { label: 'Saliste en búsquedas', icon: 'route', tone: 'orange', value: st.searches.toLocaleString('es-PR'), hint: `${st.visitors.toLocaleString('es-PR')} navegadores distintos visitaron las fichas` },
            { label: 'Ventas cobradas', icon: 'bag', tone: 'teal', value: money(cobrado), hint: pendiente ? `${money(pendiente)} pendiente` : `${rate}% de las visitas te contactaron` },
          ]}
        />
      </Sec>

      <BusinessHint kind="report" title="Compara el mismo periodo">Prueba 7, 30 o 90 días. Los contactos son acciones, no ventas.</BusinessHint>
      <Sec title="Visitas y contactos por día">
        <div className="st-two">
          <DayChart data={st.views} title="Visitas" unit="visitas" />
          <DayChart data={st.contacts} title="Contactos (llamar, WhatsApp, mensajes…)" unit="contactos" tone="ink" />
        </div>
      </Sec>

      <Sec title="Qué tocan en tu perfil">
        <HBars items={st.actions.map((a) => ({ label: a.label, n: a.n }))} empty="Cuando alguien toque Llamar, WhatsApp, Cómo llegar, tu web o tus redes, lo verás aquí." />
      </Sec>

      <Sec title="Cómo te encuentran">
        <div className="st-two">
          <div>
            <p className="st-note" style={{ margin: '0 0 6px' }}>
              Palabras que buscaron cuando saliste en los resultados
            </p>
            <HBars items={st.queries.map((q) => ({ label: `“${q.key}”`, n: q.n }))} empty="Todavía no has salido en búsquedas en este periodo." />
          </div>
          <div>
            <p className="st-note" style={{ margin: '0 0 6px' }}>
              Pueblos que buscaron
            </p>
            <HBars items={st.towns.map((t) => ({ label: <span style={{ textTransform: 'capitalize' }}>{t.key}</span>, n: t.n }))} empty="Cuando busquen tu tipo de negocio en un pueblo, saldrá aquí." />
          </div>
        </div>
      </Sec>

      <Sec title="Ventas" right={<Link href="/panel/ventas">Ver todas</Link>}>
        <table className="st-table">
          <thead>
            <tr>
              <th>Tipo</th>
              <th className="n">Cantidad</th>
              <th className="n">Cobrado</th>
              <th className="n">Pendiente</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['Reservas', sales.reservas, '/panel?tab=reservas'],
                ['Pedidos de la tienda', sales.pedidos, '/panel/tienda'],
                ['Boletos', sales.boletos, '/panel?tab=eventos'],
                ['Facturas', sales.facturas, '/panel/facturas'],
              ] as const
            ).map(([label, s, href]) => (
              <tr key={label}>
                <td>
                  <Link href={href}>{label}</Link>
                </td>
                <td className="n">{s.n}</td>
                <td className="n">{money(s.cobrado)}</td>
                <td className="n">{money(s.pendiente)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Sec>

      {focus && bench && (
        <Sec title={`Comparado con otros negocios`} last={n <= 1}>
          <table className="st-table">
            <thead>
              <tr>
                <th>En {days} días</th>
                <th className="n">{chosen ? 'Tu negocio' : 'Tu promedio'}</th>
                <th className="n">{catLabel}</th>
                <th className="n" style={{ textTransform: 'capitalize' }}>{focus.town || 'Tu pueblo'}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Visitas</td>
                <td className="n">
                  <b>{fmt(myAvgViews)}</b>
                </td>
                <td className="n">{fmt(bench.catAvgViews)}</td>
                <td className="n">{fmt(bench.townAvgViews)}</td>
              </tr>
              <tr>
                <td>Contactos</td>
                <td className="n">
                  <b>{fmt(myAvgContacts)}</b>
                </td>
                <td className="n">{fmt(bench.catAvgContacts)}</td>
                <td className="n">{fmt(bench.townAvgContacts)}</td>
              </tr>
            </tbody>
          </table>
          <p className="st-note">
            Promedio de {bench.catN} negocios de {catLabel} y {bench.townN} de {focus.town || 'tu pueblo'} en Pichea.{' '}
            {myAvgViews < bench.catAvgViews ? (
              <>
                Para subir: añade fotos, horario y video en <Link href="/panel/pagina">Mi página</Link>, o <Link href={`/planes?negocio=${focus.id}`}>destácate con Pro</Link>.
              </>
            ) : (
              'Vas por encima del promedio de tu categoría.'
            )}
          </p>
        </Sec>
      )}

      {n > 1 && !chosen && (
        <Sec title="Por negocio" last>
          <table className="st-table">
            <thead>
              <tr>
                <th>Negocio</th>
                <th className="n">Visitas</th>
                <th className="n">Contactos</th>
                <th className="n">Búsquedas</th>
              </tr>
            </thead>
            <tbody>
              {enRegion.map((l) => (
                <tr key={l.id}>
                  <td>
                    <Link href={`/panel/estadisticas?${new URLSearchParams({ negocio: l.id, dias: String(days), ...(region ? { region } : {}) })}`}>{l.name}</Link>
                  </td>
                  <td className="n">{st.byListing[l.id]?.views ?? 0}</td>
                  <td className="n">{st.byListing[l.id]?.contacts ?? 0}</td>
                  <td className="n">{st.byListing[l.id]?.searches ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Sec>
      )}
    </PanelShell></div>
  );
}
