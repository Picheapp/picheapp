import Link from 'next/link';
import { Area, Delta, Ic, Mini, days } from './Overview';
import css from './overview.module.css';

/** Resumen del Super Admin de Pichea Connect: cuentas, tarjetas, solicitudes y códigos en una sola vista. */
type Lead = { id: string; name: string; business: string; phone: string; handled: boolean; created_at: string; plan: string | null };
type Redeem = { code: string; listing_id: string; created_at: string; free_until: string | null; ended_at: string | null; listings: { name: string } | null };
const fmt = new Intl.NumberFormat('es-PR');
const when = new Intl.DateTimeFormat('es-PR', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Puerto_Rico' });
const prDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Puerto_Rico' });
const count = (ds: string[], at: string[]) => ds.map(d => at.filter(x => x === d).length);

export default function AdminOverview({ accounts, accountsTotal, cards, publicCards, openLeads, leads, redeemed, promosActive, base }: {
  accounts: number | null; accountsTotal: number | null; cards: number | null; publicCards: number | null; openLeads: number | null;
  leads: Lead[]; redeemed: Redeem[]; promosActive: number; base: string;
}) {
  const ds = days(30);
  const leadDays = count(ds, leads.map(l => prDay(l.created_at))), codeDays = count(ds, redeemed.map(r => prDay(r.created_at)));
  const pct = (a: number | null, b: number | null) => (a !== null && b ? Math.round((a / b) * 100) + '%' : '—');
  const num = (v: number | null) => (v === null ? '—' : fmt.format(v));
  const kpis = [
    { n: 'card', label: 'Negocios con Connect', v: num(accounts), sub: accountsTotal !== null ? fmt.format(accountsTotal) + ' cuentas en total' : '', tone: 'red', href: base + '?paso=membresias' },
    { n: 'user', label: 'Tarjetas registradas', v: num(cards), sub: pct(publicCards, cards) + ' visibles al público', tone: 'blue', href: '/sistema/connect/tarjetas' },
    { n: 'eye', label: 'Tarjetas públicas', v: num(publicCards), sub: 'Abiertas en picheapp.com', tone: 'green', href: '/sistema/connect/tarjetas' },
    { n: 'inbox', label: 'Solicitudes por atender', v: num(openLeads), trend: leadDays, note: fmt.format(leadDays.reduce((a, b) => a + b, 0)) + ' recibidas en 30 días', tone: 'amber', href: base + '?paso=solicitudes' },
    { n: 'tap', label: 'Activados con código', v: fmt.format(redeemed.length) + (redeemed.length >= 20 ? '+' : ''), trend: codeDays, tone: 'violet', href: base + '?paso=codigos' },
  ];
  const pending = leads.filter(l => !l.handled).slice(0, 5);
  const feed = [
    ...leads.slice(0, 8).map(l => ({ key: 'l' + l.id, at: Date.parse(l.created_at), icon: 'inbox', tone: l.handled ? 'blue' : 'amber', title: l.business + ' pidió la tarjeta digital', sub: [l.name, l.plan && 'Plan ' + l.plan, l.handled ? 'Atendida' : 'Por atender'].filter(Boolean).join(' · '), href: base + '?paso=solicitudes' })),
    ...redeemed.slice(0, 8).map(r => ({ key: 'r' + r.code + r.listing_id, at: Date.parse(r.created_at), icon: 'check', tone: r.ended_at ? 'blue' : 'green', title: (r.listings?.name ?? 'Un negocio') + ' activó ' + r.code, sub: r.ended_at ? 'Tiempo gratis terminado' : r.free_until ? 'Gratis hasta ' + prDay(r.free_until) : 'Activo', href: base + '?listing=' + encodeURIComponent(r.listing_id) + '&paso=activar' })),
  ].sort((p, q) => q.at - p.at).slice(0, 7);
  const quick = [
    { n: 'card', label: 'Ver todas las tarjetas', hint: 'Buscar y revisar', href: '/sistema/connect/tarjetas' },
    { n: 'plus', label: 'Activar un negocio', hint: 'Acceso manual o GRATIS2027', href: base + '?paso=activar' },
    { n: 'tap', label: 'Códigos promocionales', hint: promosActive + (promosActive === 1 ? ' activo' : ' activos'), href: base + '?paso=codigos' },
    { n: 'brush', label: 'Marca propia', hint: 'Logo y color por negocio', href: base + '?paso=marca' },
    { n: 'chart', label: 'Catálogo de planes', hint: 'Precios de Connect', href: base + '?paso=catalogo' },
    { n: 'wallet', label: 'Pagos de Pichea', hint: 'Cobros y facturas', href: '/admin?tab=pagos' },
  ];

  return <div className={css.ov}>
    <header className={css.head}>
      <div>
        <p className={css.kicker}>Super Admin · Pichea Connect</p>
        <h2>Tarjetas digitales en Pichea</h2>
        <p className={css.meta}>
          <span className={css.pill + ' ' + ((openLeads ?? 0) ? '' : css.ok)}><i />{(openLeads ?? 0) ? fmt.format(openLeads ?? 0) + ' solicitudes por atender' : 'Sin solicitudes pendientes'}</span>
          <span className={css.pill}>{promosActive} {promosActive === 1 ? 'código activo' : 'códigos activos'}</span>
        </p>
      </div>
      <div className={css.headBtns}>
        <Link className={css.primary} href={base + '?paso=activar'}><Ic n="plus" />Activar negocio</Link>
        <Link className={css.ghost} href="/sistema/connect/tarjetas"><Ic n="card" />Ver tarjetas</Link>
      </div>
    </header>

    <section className={css.kpis} aria-label="Números clave">
      {kpis.map(k => <Link key={k.label} href={k.href} className={css.kpi} data-tone={k.tone} style={{ textDecoration: 'none' }}>
        <div className={css.kpiTop}><i><Ic n={k.n} /></i><span>{k.label}</span></div>
        <strong>{k.v}</strong>
        {k.trend ? <>{'note' in k && k.note ? <small className={css.flat}>{k.note}</small> : <Delta v={k.trend} />}<Mini v={k.trend} /></> : <small className={css.flat}>{k.sub}</small>}
      </Link>)}
    </section>

    <div className={css.grid2}>
      <section className={css.box + ' ' + css.wide}>
        <div className={css.boxHead}><h3>Solicitudes y activaciones · 30 días</h3>
          <p className={css.legend}><span data-c="red" />Solicitudes <span data-c="blue" />Activados con código</p></div>
        <Area bars ds={ds} a={leadDays} b={codeDays} label={`Por día: ${leadDays.reduce((a, b) => a + b, 0)} solicitudes y ${codeDays.reduce((a, b) => a + b, 0)} activaciones con código en 30 días.`} />
      </section>
      <section className={css.box}>
        <div className={css.boxHead}><h3>Por atender</h3><Link href={base + '?paso=solicitudes'}>Ver todas <Ic n="arrow" s={14} /></Link></div>
        {pending.length ? <ol className={css.feed}>{pending.map(l => <li key={l.id}><i data-tone="amber"><Ic n="inbox" s={16} /></i>
          <a href={'https://wa.me/' + l.phone.replace(/\D/g, '')} target="_blank" rel="noreferrer"><strong>{l.business}</strong><small>{l.name} · {when.format(new Date(l.created_at))} · WhatsApp</small></a></li>)}</ol>
          : <p className={css.empty}>Todo atendido. Las solicitudes nuevas de /tarjeta-digital salen aquí.</p>}
      </section>
    </div>

    <div className={css.grid2}>
      <section className={css.box + ' ' + css.wide}>
        <div className={css.boxHead}><h3>Actividad reciente</h3></div>
        {feed.length ? <ol className={css.feed}>{feed.map(f => <li key={f.key}><i data-tone={f.tone}><Ic n={f.icon} s={16} /></i><Link href={f.href}><strong>{f.title}</strong><small>{when.format(new Date(f.at))} · {f.sub}</small></Link></li>)}</ol>
          : <p className={css.empty}>Aquí salen las solicitudes y los negocios que activan con código.</p>}
      </section>
      <section className={css.box}>
        <div className={css.boxHead}><h3>Accesos rápidos</h3></div>
        <nav className={css.quick} aria-label="Herramientas de Connect">{quick.map(q => <Link key={q.label} href={q.href}><i><Ic n={q.n} /></i><span><strong>{q.label}</strong><small>{q.hint}</small></span></Link>)}</nav>
      </section>
    </div>
  </div>;
}
