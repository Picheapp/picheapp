import Link from 'next/link';
import type { ReactNode } from 'react';
import { Area, Ic, Mini, days } from '@/components/connect/Overview';
import { RegionLinks } from '@/app/panel/BusinessOverview';
import type { ListingStats } from '@/lib/stats';
import css from './business-home.module.css';

/** Resumen de Mi negocio estilo Zoho: números arriba, gráfica, tareas del día, negocios y herramientas en tarjetas. */
export type HomeListing = {
  id: string; name: string; plan: string; town?: string | null; region?: string | null; lat?: number | null; lng?: number | null;
  pct: number; missing: { key: string; label: string; href: string }[];
};
export type HomeTodo = { label: string; href: string; n?: number; tone?: 'red' | 'blue' | 'green' | 'amber' | 'violet' };
export type HomeTool = { label: string; href: string; note: string; icon: string };

const fmt = new Intl.NumberFormat('es-PR');
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);

function Change({ now, before }: { now: number; before: number }) {
  if (!now && !before) return <small className={css.flat}>Sin actividad aún</small>;
  if (!before) return <small className={css.up}>Nuevo este mes</small>;
  const p = Math.round(((now - before) / before) * 100);
  return <small className={p > 0 ? css.up : p < 0 ? css.down : css.flat}>{p > 0 ? '▲ ' : p < 0 ? '▼ ' : ''}{Math.abs(p)}% vs. 30 días antes</small>;
}

function Card({ title, sub, action, children, className }: { title: string; sub?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`${css.box} ${className ?? ''}`}>
    <div className={css.boxHead}><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{action}</div>
    {children}
  </section>;
}

export default function BusinessHome({ stats, sales, salesNote, rating, ratingNote, listings, todos, tools, regions }: {
  stats: ListingStats | null; sales: string; salesNote: string; rating: string; ratingNote: string;
  listings: HomeListing[]; todos: HomeTodo[]; tools: HomeTool[]; regions: Parameters<typeof RegionLinks>[0]['listings'];
}) {
  const ds = days(30);
  const pick = (pts?: { day: string; value: number }[]) => ds.map(d => pts?.find(p => p.day === d)?.value ?? 0);
  const views = pick(stats?.views), contacts = pick(stats?.contacts);
  const ready = Boolean(stats?.ready);
  const kpis = [
    { n: 'eye', label: 'Visitas (30 días)', v: views, total: stats?.totalViews ?? sum(views), before: stats?.prevViews ?? 0, tone: 'red' },
    { n: 'chat', label: 'Contactos (30 días)', v: contacts, total: stats?.totalContacts ?? sum(contacts), before: stats?.prevContacts ?? 0, tone: 'blue' },
  ];
  return <div className={css.home}>
    <div className={css.kpis}>
      {kpis.map(k => <div key={k.label} className={css.kpi} data-tone={k.tone}>
        <div className={css.kpiTop}><span><Ic n={k.n} s={16} />{k.label}</span><Mini v={k.v} /></div>
        <b>{ready ? fmt.format(k.total) : '—'}</b>
        {ready ? <Change now={k.total} before={k.before} /> : <small className={css.flat}>Las estadísticas se están preparando</small>}
      </div>)}
      <div className={css.kpi} data-tone="green">
        <div className={css.kpiTop}><span><Ic n="wallet" s={16} />Ventas cobradas (30 días)</span></div>
        <b>{sales}</b><small className={css.flat}>{salesNote}</small>
      </div>
      <div className={css.kpi} data-tone="amber">
        <div className={css.kpiTop}><span><Ic n="star" s={16} />Reseñas</span></div>
        <b>{rating}</b><small className={css.flat}>{ratingNote}</small>
      </div>
    </div>

    <div className={css.row}>
      <Card title="Visitas y contactos" sub="Últimos 30 días, todos tus negocios" className={css.wide}
        action={<Link href="/panel/estadisticas" className={css.pill}>Ver estadísticas</Link>}>
        <div className={css.legend}><span><i style={{ background: '#f52235' }} />Visitas</span><span><i style={{ background: '#2563eb' }} />Contactos</span></div>
        <Area ds={ds} a={views} b={contacts} label={`Visitas y contactos por día. Total: ${sum(views)} visitas y ${sum(contacts)} contactos en 30 días.`} />
      </Card>
      <Card title="Qué hacer hoy" sub={todos.some(t => t.n) ? 'Lo que espera por ti' : 'Todo al día'}>
        <ul className={css.todo}>
          {todos.map(t => <li key={t.label}><Link href={t.href}>
            <span className={css.dot} data-tone={t.tone ?? 'blue'} />
            <span className={css.todoText}>{t.label}</span>
            {t.n ? <em>{t.n}</em> : <Ic n="chev" s={16} />}
          </Link></li>)}
        </ul>
      </Card>
    </div>

    <div className={css.row}>
      <Card title="Tus negocios" sub={`${listings.length} en Pichea`} className={css.wide}
        action={<Link href="/publicar" className={css.pill}>Añadir negocio</Link>}>
        <div id="completar-perfiles" className={css.table} role="table" aria-label="Tus negocios">
          <div className={css.th} role="row"><span role="columnheader">Negocio</span><span role="columnheader">Plan</span><span role="columnheader">Visitas</span><span role="columnheader">Perfil</span><span role="columnheader" /></div>
          {listings.map(l => {
            const b = stats?.byListing?.[l.id];
            return <div key={l.id} className={css.tr} role="row">
              <span role="cell" className={css.name}><strong>{l.name}</strong>{l.missing.length ? <small>Falta: {l.missing.slice(0, 3).map(m => m.label).join(', ')}{l.missing.length > 3 ? '…' : ''}</small> : <small className={css.up}>Perfil completo</small>}</span>
              <span role="cell"><span className={css.plan} data-plan={l.plan}>{l.plan === 'premium' ? 'Premium' : l.plan === 'pro' ? 'Pro' : 'Gratis'}</span></span>
              <span role="cell" className={css.num}>{b ? fmt.format(b.views) : '—'}<small>{b ? `${fmt.format(b.contacts)} contactos` : ''}</small></span>
              <span role="cell" className={css.bar}><i style={{ width: `${l.pct}%` }} data-done={l.pct === 100 || undefined} /><b>{l.pct}%</b></span>
              <span role="cell" className={css.go}>{l.missing[0] ? <Link href={l.missing[0].href}>Completar</Link> : <Link href={`/panel/pagina?id=${l.id}`}>Editar</Link>}</span>
            </div>;
          })}
        </div>
      </Card>
      <Card title="Herramientas" sub="Lo que más usas">
        <div className={css.tools}>
          {tools.map(t => <Link key={t.href + t.label} href={t.href} className={css.tool}>
            <span className={css.toolIc}><Ic n={t.icon} s={18} /></span>
            <span><strong>{t.label}</strong><small>{t.note}</small></span>
          </Link>)}
        </div>
      </Card>
    </div>

    {regions.length > 0 && <section className={css.box}><RegionLinks listings={regions} /></section>}
  </div>;
}
