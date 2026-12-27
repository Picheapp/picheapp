import Link from 'next/link';
import type { ReactNode } from 'react';
import css from './overview.module.css';

/** Resumen de Pichea Connect: todo lo importante de las tarjetas en una sola vista, estilo panel de Zoho. */
export type OvStat = { card_id: string; day: string; item: string; hits: number };
export type OvCard = { id: string; name: string; role: string; photo: string | null; live: boolean; hidden: boolean; profile: string | null };
export type OvContact = { id: string; name: string | null; card: string; created_at: string };
export type OvAppt = { id: string; name: string; starts_at: string; status: string };
export type OvSetup = { key: string; label: string; done: boolean; href: string };

const DAY = 86_400_000;
const scan = ['qr', 'nfc'], wallet = ['apple', 'google'], notTaps = ['view', ...scan, ...wallet, 'contact'];
const fmt = new Intl.NumberFormat('es-PR');
const short = new Intl.DateTimeFormat('es-PR', { day: 'numeric', month: 'short', timeZone: 'America/Puerto_Rico' });
const when = new Intl.DateTimeFormat('es-PR', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Puerto_Rico' });
const actions: [string, string][] = [['chat', 'WhatsApp'], ['phone', 'Llamadas'], ['mail', 'Email'], ['booking', 'Citas'], ['share', 'Compartir'], ['qr', 'Código QR'], ['nfc', 'NFC'], ['apple', 'Apple Wallet'], ['google', 'Google Wallet']];

const I: Record<string, ReactNode> = {
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  qr: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
  wallet: <><rect x="3" y="6" width="18" height="14" rx="3" /><path d="M3 10h18M16 15h2" /></>,
  tap: <><path d="M9 11V5a2 2 0 1 1 4 0v6" /><path d="M13 9a2 2 0 1 1 4 0v3a2 2 0 1 1 4 0v2a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.4L5 15a2 2 0 0 1 3.4-2L9 14" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  card: <><rect x="2" y="5" width="20" height="14" rx="3" /><circle cx="8" cy="12" r="2.4" /><path d="M13 10h5M13 14h3" /></>,
  inbox: <><path d="M3 13h5l1.5 3h5L16 13h5" /><path d="M5 5h14l2 8v6H3v-6Z" /></>,
  brush: <><path d="M14 4l6 6-8.5 8.5a3 3 0 0 1-4.2 0l-1.8-1.8a3 3 0 0 1 0-4.2Z" /><path d="M5 19c-1 1-2 1-3 1 0-1 0-2 1-3" /></>,
  cal: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18" /></>,
  btn: <><rect x="3" y="8" width="18" height="8" rx="4" /><path d="M8 12h8" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  share: <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></>,
  ext: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" /></>,
  check: <path d="m5 12 5 5 9-10" />,
  arrow: <path d="m9 6 6 6-6 6" />,
  chat: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />,
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z" />,
  chev: <path d="m9 6 6 6-6 6" />,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>,
  bell: <><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></>,
  team: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 20a6.5 6.5 0 0 0-3-5.5" /></>,
  receipt: <><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2V3Z" /><path d="M9 8h6M9 12h6" /></>,
  spark: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />,
  gift: <><rect x="3" y="8" width="18" height="13" rx="2" /><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1.5S10 8 12 8Zm0 0c2-4 6-4 6-1.5S14 8 12 8Z" /></>,
};
export const Ic = ({ n, s = 18 }: { n: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[n]}</svg>;

export function days(n: number) { return Array.from({ length: n }, (_, i) => new Date(Date.now() - (n - 1 - i) * DAY).toISOString().slice(0, 10)); }
function series(rows: OvStat[], keys: string[] | ((item: string) => boolean), ds: string[]) {
  const ok = typeof keys === 'function' ? keys : (x: string) => keys.includes(x);
  return ds.map(d => rows.filter(r => r.day === d && ok(r.item)).reduce((n, r) => n + r.hits, 0));
}
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);

export function Delta({ v }: { v: number[] }) {
  const now = sum(v.slice(15)), before = sum(v.slice(0, 15));
  if (!now && !before) return <small className={css.flat}>Sin actividad aún</small>;
  if (!before) return <small className={css.up}>Nuevo esta quincena</small>;
  const p = Math.round(((now - before) / before) * 100);
  return <small className={p > 0 ? css.up : p < 0 ? css.down : css.flat}>{p > 0 ? '▲ ' : p < 0 ? '▼ ' : ''}{Math.abs(p)}% vs. 15 días antes</small>;
}

export function Mini({ v }: { v: number[] }) {
  const max = Math.max(1, ...v), w = 100, h = 28;
  const d = v.map((y, i) => (i ? 'L' : 'M') + (i * (w / (v.length - 1))).toFixed(1) + ' ' + (h - 3 - (y / max) * (h - 6)).toFixed(1)).join(' ');
  return <svg className={css.mini} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>;
}

export function Area({ ds, a, b, label, bars }: { ds: string[]; a: number[]; b: number[]; label?: string; bars?: boolean }) {
  // Las líneas se estiran con la caja; los números de los ejes son texto normal, así se leen igual en el celular.
  const w = 300, h = 100, n = ds.length, max = Math.max(4, ...a, ...b), top = Math.ceil(max / 4) * 4;
  const x = (i: number) => (i * w) / (n - 1), y = (v: number) => h - (v / top) * h;
  const line = (v: number[]) => v.map((k, i) => (i ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(k).toFixed(2)).join(' ');
  const ticks = [4, 3, 2, 1, 0].map(i => (top / 4) * i);
  const slot = w / n, bw = slot / 2 - .6;
  return <div className={css.chart} role="img" aria-label={label ?? `Visitas y escaneos por día. Total: ${sum(a)} visitas y ${sum(b)} escaneos en 30 días.`}>
    <div className={css.yAxis} aria-hidden="true">{ticks.map(t => <span key={t}>{fmt.format(t)}</span>)}</div>
    <div className={css.plot}>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="ovA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f52235" stopOpacity=".28" /><stop offset="1" stopColor="#f52235" stopOpacity="0" /></linearGradient>
          <linearGradient id="ovB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2563eb" stopOpacity=".18" /><stop offset="1" stopColor="#2563eb" stopOpacity="0" /></linearGradient>
        </defs>
        {ticks.map(t => <line key={t} x1={0} x2={w} y1={y(t)} y2={y(t)} className={css.grid} vectorEffect="non-scaling-stroke" />)}
        {bars ? ds.map((d, i) => <g key={d}>
          {a[i] > 0 && <rect x={i * slot + .3} y={y(a[i])} width={bw} height={h - y(a[i])} fill="#f52235" />}
          {b[i] > 0 && <rect x={i * slot + .3 + bw} y={y(b[i])} width={bw} height={h - y(b[i])} fill="#2563eb" />}
        </g>) : <>
          <path d={line(b) + ` L${w} ${h} L0 ${h} Z`} fill="url(#ovB)" />
          <path d={line(a) + ` L${w} ${h} L0 ${h} Z`} fill="url(#ovA)" />
          <path d={line(b)} fill="none" stroke="#2563eb" strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <path d={line(a)} fill="none" stroke="#f52235" strokeWidth="2.6" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </>}
      </svg>
      <div className={css.xAxis} aria-hidden="true">{[0, 7, 14, 21, n - 1].map(i => <span key={i} style={{ left: (bars ? ((i + .5) / n) : i / (n - 1)) * 100 + '%' }}>{short.format(new Date(ds[i] + 'T12:00:00Z'))}</span>)}</div>
    </div>
  </div>;
}

function Ring({ done, total }: { done: number; total: number }) {
  const p = total ? done / total : 0, c = 2 * Math.PI * 30;
  return <svg className={css.ring} viewBox="0 0 76 76" role="img" aria-label={`${done} de ${total} listos`}>
    <circle cx="38" cy="38" r="30" className={css.ringBg} /><circle cx="38" cy="38" r="30" className={css.ringFg} strokeDasharray={`${(p * c).toFixed(1)} ${c.toFixed(1)}`} transform="rotate(-90 38 38)" />
    <text x="38" y="43" textAnchor="middle">{Math.round(p * 100)}%</text>
  </svg>;
}

export default function ConnectOverview({ business, route, stats, cards, max, contacts, appts, setup, freeUntil, qrHref, error }: {
  business: string; route: string; stats: OvStat[]; cards: OvCard[]; max: number; contacts: OvContact[]; appts: OvAppt[]; setup: OvSetup[];
  freeUntil: string | null; qrHref: string | null; error?: boolean;
}) {
  const ds = days(30), live = cards.filter(c => c.live).length;
  const views = series(stats, ['view'], ds), scans = series(stats, scan, ds), saves = series(stats, ['contact'], ds), wal = series(stats, wallet, ds), taps = series(stats, (x) => !notTaps.includes(x), ds);
  const kpis = [
    { n: 'eye', label: 'Visitas', v: views, tone: 'red' },
    { n: 'qr', label: 'Escaneos QR y NFC', v: scans, tone: 'blue' },
    { n: 'user', label: 'Guardar contacto', v: saves, tone: 'green' },
    { n: 'wallet', label: 'Clics en Wallet', v: wal, tone: 'violet' },
    { n: 'tap', label: 'Toques en botones', v: taps, tone: 'amber' },
  ];
  const byAction = actions.map(([id, label]) => ({ id, label, hits: stats.filter(s => s.item === id).reduce((n, s) => n + s.hits, 0) })).sort((p, q) => q.hits - p.hits);
  const topHit = Math.max(1, ...byAction.map(a => a.hits));
  const perCard = cards.map(c => {
    const mine = stats.filter(s => s.card_id === c.id), get = (k: string[]) => mine.filter(s => k.includes(s.item)).reduce((n, s) => n + s.hits, 0);
    return { ...c, views: get(['view']), scans: get(scan), saves: get(['contact']) };
  }).sort((p, q) => q.views - p.views || q.scans - p.scans);
  const feed = [
    ...contacts.map(c => ({ key: 'c' + c.id, at: Date.parse(c.created_at), icon: 'inbox', tone: 'green', title: (c.name || 'Alguien') + ' te dejó sus datos', sub: 'Desde la tarjeta de ' + c.card, href: route + '&paso=contactos' })),
    ...appts.map(a => ({ key: 'a' + a.id, at: Date.parse(a.starts_at), icon: 'cal', tone: a.status === 'confirmed' ? 'blue' : 'amber', title: 'Cita de ' + a.name + (a.status === 'confirmed' ? ' · Confirmada' : ' · Por confirmar'), sub: when.format(new Date(a.starts_at)), href: route + '&paso=booking' })),
  ].sort((p, q) => q.at - p.at).slice(0, 6);
  const toConfirm = appts.filter(a => a.status !== 'confirmed' && Date.parse(a.starts_at) >= Date.now()).length;
  const ready = setup.filter(x => x.done).length, first = cards.find(c => c.live && c.profile);
  const quick = [
    { n: 'card', label: 'Tarjetas', hint: live + ' de ' + max + ' activas', href: route + '&paso=tarjeta' },
    { n: 'inbox', label: 'Contactos', hint: contacts.length ? contacts.length + ' recibidos' : 'Buzón de mensajes', href: route + '&paso=contactos' },
    { n: 'brush', label: 'Marca', hint: 'Logo, colores y fotos', href: route + '&paso=marca' },
    { n: 'cal', label: 'Booking Pro', hint: toConfirm ? toConfirm + ' por confirmar' : 'Citas y servicios', href: route + '&paso=booking', alert: toConfirm > 0 },
    { n: 'btn', label: 'Botón de cita', hint: 'Texto y enlace', href: route + '&paso=cita' },
    { n: 'chart', label: 'Tus números', hint: 'Detalle por acción', href: route + '&paso=numeros' },
  ];

  return <div className={css.ov}>
    <header className={css.head}>
      <div>
        <p className={css.kicker}>Resumen · Últimos 30 días</p>
        <h2>{business}</h2>
        <p className={css.meta}>
          <span className={css.pill + ' ' + (live ? css.ok : '')}><i />{live ? live + (live === 1 ? ' tarjeta publicada' : ' tarjetas publicadas') : 'Ninguna tarjeta publicada'}</span>
          <span className={css.pill}>{cards.length} de {max} tarjetas</span>
          {freeUntil && <span className={css.pill}>Gratis hasta el {new Date(freeUntil).toLocaleDateString('es-PR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Puerto_Rico' })}</span>}
        </p>
      </div>
      <div className={css.headBtns}>
        <Link className={css.primary} href={route + '&new=1&paso=tarjeta'}><Ic n="plus" />Nueva tarjeta</Link>
        {qrHref && <Link className={css.ghost} href={qrHref}><Ic n="qr" />Mostrar mi QR</Link>}
        {first?.profile && <a className={css.ghost} href={first.profile} target="_blank" rel="noreferrer"><Ic n="ext" />Ver mi tarjeta</a>}
      </div>
    </header>

    {error ? <p role="alert" className={css.box}>No se pudieron cargar las estadísticas. Vuelve a cargar el panel.</p> : <>
      <section className={css.kpis} aria-label="Números clave">
        {kpis.map(k => <article key={k.label} className={css.kpi} data-tone={k.tone}>
          <div className={css.kpiTop}><i><Ic n={k.n} /></i><span>{k.label}</span></div>
          <strong>{fmt.format(sum(k.v))}</strong>
          <Delta v={k.v} />
          <Mini v={k.v} />
        </article>)}
      </section>

      <div className={css.grid2}>
        <section className={css.box + ' ' + css.wide}>
          <div className={css.boxHead}><h3>Actividad diaria</h3>
            <p className={css.legend}><span data-c="red" />Visitas <span data-c="blue" />Escaneos</p></div>
          <Area ds={ds} a={views} b={scans} />
        </section>
        <section className={css.box}>
          <div className={css.boxHead}><h3>Qué tocan en tu tarjeta</h3></div>
          {byAction.every(a => !a.hits) ? <p className={css.empty}>Cuando la gente toque WhatsApp, llamar o citas, lo verás aquí.</p> :
            <ul className={css.bars}>{byAction.filter(a => a.hits).slice(0, 6).map(a => <li key={a.id}><span>{a.label}</span><b>{fmt.format(a.hits)}</b><i style={{ width: Math.max(4, (a.hits / topHit) * 100) + '%' }} /></li>)}</ul>}
        </section>
      </div>

      <div className={css.grid2}>
        <section className={css.box + ' ' + css.wide}>
          <div className={css.boxHead}><h3>Tus tarjetas</h3><Link href={route + '&paso=tarjeta'}>Ver todas <Ic n="arrow" s={14} /></Link></div>
          {perCard.length ? <div className={css.table} role="table" aria-label="Tarjetas y sus números">
            <div role="row" className={css.th}><span role="columnheader">Tarjeta</span><span role="columnheader">Visitas</span><span role="columnheader">Escaneos</span><span role="columnheader">Contactos</span></div>
            {perCard.slice(0, 5).map(c => <Link role="row" key={c.id} className={css.tr} href={route + '&edit=' + encodeURIComponent(c.id) + '&paso=tarjeta'}>
              <span role="cell" className={css.who}><b className={css.face}>{c.photo ? <img src={c.photo} alt="" /> : c.name.trim()[0]?.toUpperCase()}</b>
                <span><strong>{c.name}</strong><small>{c.role || (c.live ? 'Publicada' : c.hidden ? 'Espera aprobación' : 'Borrador')}</small></span>
                <em className={c.live ? css.on : c.hidden ? css.wait : ''}>{c.live ? 'Publicada' : c.hidden ? 'Oculta' : 'Borrador'}</em></span>
              <span role="cell" data-l="Visitas">{fmt.format(c.views)}</span><span role="cell" data-l="Escaneos">{fmt.format(c.scans)}</span><span role="cell" data-l="Contactos">{fmt.format(c.saves)}</span>
            </Link>)}
          </div> : <p className={css.empty}>Todavía no tienes tarjetas. <Link href={route + '&new=1&paso=tarjeta'}>Crea la primera</Link>.</p>}
        </section>
        <section className={css.box}>
          <div className={css.boxHead}><h3>Tu tarjeta al 100%</h3></div>
          <div className={css.setupTop}><Ring done={ready} total={setup.length} /><p><strong>{ready} de {setup.length} listos</strong>{ready < setup.length ? 'Completa lo que falta para que más gente te contacte.' : 'Todo listo. Comparte tu QR.'}</p></div>
          <ul className={css.checks}>{setup.map(x => <li key={x.key} data-done={x.done || undefined}>{x.done ? <span className={css.tick}><Ic n="check" s={14} /></span> : <span className={css.dot} />}{x.done ? <span>{x.label}</span> : <Link href={x.href}>{x.label}</Link>}</li>)}</ul>
        </section>
      </div>

      <div className={css.grid2}>
        <section className={css.box + ' ' + css.wide}>
          <div className={css.boxHead}><h3>Actividad reciente</h3></div>
          {feed.length ? <ol className={css.feed}>{feed.map(f => <li key={f.key}><i data-tone={f.tone}><Ic n={f.icon} s={16} /></i><Link href={f.href}><strong>{f.title}</strong><small>{f.sub}</small></Link></li>)}</ol>
            : <p className={css.empty}>Aquí verás los contactos que te dejen y las citas que pidan desde tu tarjeta.</p>}
        </section>
        <section className={css.box}>
          <div className={css.boxHead}><h3>Accesos rápidos</h3></div>
          <nav className={css.quick} aria-label="Partes de tu panel">{quick.map(q => <Link key={q.label} href={q.href}><i><Ic n={q.n} /></i><span><strong>{q.label}</strong><small data-alert={q.alert || undefined}>{q.hint}</small></span></Link>)}</nav>
        </section>
      </div>
    </>}
  </div>;
}
