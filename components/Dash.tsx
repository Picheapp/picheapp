import Link from 'next/link';
import type { ReactNode } from 'react';
import { T,Tx,LanguageToggle } from './I18n';
import Icon from './Icon';
import CatIcon from './CatIcon';
import type { Session } from '@/lib/auth';
import './dash.css';
import './stats.css';
import { dashboardTabGroups, type DashboardTab } from './dashboard-tab-groups';

export const STATUS_CHIP: Record<string, { label: string; bg: string; fg: string }> = {
  pending: { label: 'Pendiente', bg: '#FFF4D6', fg: '#8A5A00' },
  approved: { label: 'Aprobado', bg: '#EAF6EF', fg: '#1E6B3E' },
  confirmed: { label: 'Confirmada', bg: '#EAF6EF', fg: '#1E6B3E' },
  rejected: { label: 'Rechazado', bg: '#FDE2E4', fg: '#9B1C1C' },
  cancelled: { label: 'Cancelado', bg: '#ECEFF3', fg: '#4A5568' },
  sold: { label: 'Vendido', bg: '#E3EEF8', fg: '#2b2b2b' },
  open: { label: 'Abierta', bg: '#E0F4FA', fg: '#0F6E8C' },
  assigned: { label: 'Asignada', bg: '#F1E8FD', fg: '#6B21A8' },
  done: { label: 'Completada', bg: '#EAF6EF', fg: '#1E6B3E' },
  accepted: { label: 'Aceptada', bg: '#EAF6EF', fg: '#1E6B3E' },
  reserved: { label: 'Reservado', bg: '#FFF4D6', fg: '#8A5A00' },
  paid: { label: 'Pagado', bg: '#EAF6EF', fg: '#1E6B3E' },
  used: { label: 'Usado', bg: '#ECEFF3', fg: '#4A5568' },
  failed: { label: 'Falló', bg: '#FDE2E4', fg: '#9B1C1C' },
  refunded: { label: 'Reembolsado', bg: '#ECEFF3', fg: '#4A5568' },
  reported: { label: 'Reportada', bg: '#FDE2E4', fg: '#9B1C1C' },
  hidden: { label: 'Oculta', bg: '#ECEFF3', fg: '#4A5568' },
  active: { label: 'Activo', bg: '#E5F4EA', fg: '#1E6B3E' },
  ended: { label: 'Terminado', bg: '#EEEEEE', fg: '#555555' },
  ready: { label: 'Listo', bg: '#E5F4EA', fg: '#1E6B3E' },
  delivered: { label: 'Entregado', bg: '#EEEEEE', fg: '#333333' },
};

export function Chip({ status, label }: { status: string; label?: string }) {
  const s = STATUS_CHIP[status] || { label: status, bg: '#ECEFF3', fg: '#4A5568' };
  return (
    <span className="chip" style={{ background: s.bg, color: s.fg }}>
      <Tx text={label || s.label}/>
    </span>
  );
}

/** Accesos entre los paneles según el rol del usuario. */
export function RoleChips({ s, active, compactMobile }: { s: Session; active: string; compactMobile?: boolean }) {
  const items = [
    { href: '/perfil', label: 'Mi cuenta', show: true },
    { href: '/panel', label: 'Mi negocio', show: true },
    { href: '/vender', label: 'Vendedor', show: true },
    { href: '/admin', label: 'Admin', show: s.isAdmin },
    { href: '/sistema', label: 'Sistema', show: s.isSys },
  ];
  const allowed = items.filter((i) => i.show);
  const links = allowed.map((i) => (
    <Link key={i.href} href={i.href} className={active === i.href ? 'on' : ''} aria-current={active === i.href ? 'page' : undefined}>
      <Tx text={i.label}/>
    </Link>
  ));
  return (
    <>
      <div className={compactMobile ? 'role-chips admin-desktop-role' : 'role-chips'}>{links}</div>
      {compactMobile && (
        <details key={active} className="admin-mobile-only admin-mobile-role">
          <summary><T es="Cambiar panel" en="Switch dashboard" /></summary>
          <nav className="admin-mobile-role-links" aria-label="Paneles">{links}</nav>
        </details>
      )}
    </>
  );
}

export function DashHero({
  title,
  subtitle,
  s,
  active,
  action,
  back,
  compactMobile,
}: {
  title: string;
  subtitle?: string;
  s?: Session;
  active?: string;
  action?: ReactNode;
  back?: string;
  compactMobile?: boolean;
}) {
  return (
    <header className={compactMobile ? "dash-hero admin-mobile-hero" : "dash-hero"}>
      <div className="row between">
        <div className="row gap-12" style={{ minWidth: 0 }}>
          {back && (
            <Link href={back} className="icon-btn" aria-label="Volver">
              <Icon name="back" size={20} stroke={2.2} />
            </Link>
          )}
          <div style={{ minWidth: 0 }}>
            <h1><Tx text={title}/></h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
        </div>
        <div className="row gap-8"><LanguageToggle className="locale-mobile"/>{action}</div>
      </div>
      {s && active && <RoleChips s={s} active={active} compactMobile={compactMobile} />}
    </header>
  );
}

const TAB_ICONS: Record<string, [kind: 'i' | 'c', name: string]> = {
  reputacion: ['i','star'], negocio: ['c','briefcase'], ayuda: ['i','chat'], salir: ['i','back'], reclamaciones: ['c','hand'], calendario: ['c','book'], alertas: ['i','bell'], trip: ['i','pin'], resumen: ['i', 'grid'], estadisticas: ['c', 'pulse'], ai: ['c', 'sparkles'], tv: ['c', 'mic'], ofertas: ['c', 'percent'], noticias: ['c', 'book'], ventas: ['c', 'pulse'], reservas: ['c', 'book'], negocios: ['c', 'briefcase'], pagina: ['c', 'home'],
  facturas: ['c', 'calculator'], tienda: ['i', 'bag'], cupones: ['c', 'percent'], recursos: ['c', 'wrench'], equipo: ['c', 'users'],
  anuncios: ['c', 'mic'], resenas: ['i', 'star'], mensajes: ['i', 'chat'], eventos: ['c', 'ticket'], boletos: ['c', 'ticket'],
  billetera: ['c', 'bag'], plan: ['c', 'sparkles'], pedidos: ['c', 'cart'], productos: ['c', 'bag'], favoritos: ['i', 'heart'],
  notificaciones: ['i', 'bell'], ajustes: ['i', 'sliders'], clasificados: ['c', 'percent'], tareas: ['c', 'hammer'], usuarios: ['c', 'users'],
  roles: ['c', 'key'], moderacion: ['i', 'check'], reclamos: ['c', 'hand'], reportes: ['i', 'filter'], auditoria: ['i', 'search'],
  busquedas: ['i', 'search'], importar: ['i', 'globe'], conexiones: ['c', 'key'], dinero: ['c', 'calculator'], pagos: ['i', 'bag'],
  marca: ['c', 'sparkles'], respaldo: ['c', 'book'], push: ['i', 'bell'],
};

function TabIcon({ k }: { k: string }) {
  const [kind, name] = TAB_ICONS[k] || ['i', 'grid'];
  return <span className="dt-ic">{kind === 'c' ? <CatIcon name={name} size={17} /> : <Icon name={name as never} size={17} stroke={2} />}</span>;
}

export function DTabs({ base, tabs, tab, sub, compactMobile }: { base: string; tabs: DashboardTab[]; tab: string; sub?: boolean; compactMobile?: boolean }) {
  const groups = sub ? null : dashboardTabGroups(base, tabs);
  const links = (entries: DashboardTab[]) => entries.map((t) => (
    <Link key={t.key} href={t.href || `${base}?tab=${t.key}`} className={tab === t.key ? 'on' : ''} scroll={false} aria-current={tab === t.key ? 'page' : undefined}>
      {!sub && <TabIcon k={t.key} />}
      <span className="dt-l"><Tx text={t.label}/></span>
      {t.badge ? <em>{t.badge}</em> : null}
    </Link>
  ));
  const renderGroups = () => groups ? groups.map((group) => (
    <div key={group.label} className="dt-group" role="group" aria-label={group.label}>
      <span className="dt-group-title" aria-hidden="true"><Tx text={group.label}/></span>
      <div className="dt-group-items">{links(group.tabs)}</div>
    </div>
  )) : links(tabs);
  const label = tabs.find((entry) => entry.key === tab)?.label;
  const navigationClass = sub ? 'dtabs dsub' : groups ? 'dtabs side dt-grouped' : 'dtabs side';
  return (
    <>
      <nav className={compactMobile ? `${navigationClass} admin-desktop-nav` : navigationClass} aria-label="Secciones">
        {!sub && <span className="dt-head"><Tx text="Menú"/></span>}
        {renderGroups()}
      </nav>
      {compactMobile && (
        <details key={tab} className="admin-mobile-only admin-mobile-nav">
          <summary><T es="Secciones" en="Sections" />{label && <small><Tx text={label}/></small>}</summary>
          <nav className="admin-mobile-grouped" aria-label="Secciones">{renderGroups()}</nav>
        </details>
      )}
    </>
  );
}

export function Kpis({ items }: { items: { label: string; value: ReactNode; hint?: string; color?: string }[] }) {
  return (
    <div className="kpis">
      {items.map((k) => (
        <div key={k.label} className="kpi">
          <b style={k.color ? { color: k.color } : undefined}>{k.value}</b>
          <span><Tx text={k.label}/></span>
          {k.hint && <small style={{ color: 'var(--muted)' }}>{k.hint}</small>}
        </div>
      ))}
    </div>
  );
}

export function Bars({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="panel" style={{ paddingBottom: 30 }}>
      <div className="bars">
        {data.map((d) => (
          <div key={d.label} style={{ height: `${(d.value / max) * 100}%` }} title={`${d.label}: ${d.value}`}>
            <span>{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Sec({ title, right, children, last }: { title?: string; right?: ReactNode; children: ReactNode; last?: boolean }) {
  return (
    <section className="section" style={last ? { paddingBottom: 28 } : undefined}>
      {title && (
        <div className="section-title">
          <h2><Tx text={title}/></h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ children, cta }: { children: ReactNode; cta?: { href: string; label: string } }) {
  return (
    <div className="panel">
      <p>{children}</p>
      {cta && (
        <Link href={cta.href} className="cta" style={{ height: 46, fontSize: 15 }}>
          {cta.label}
        </Link>
      )}
    </div>
  );
}

export function Notice({ kind = 'ok', children }: { kind?: 'ok' | 'err'; children: ReactNode }) {
  return (
    <section className="section">
      <div
        className="info"
        style={kind === 'ok' ? { background: '#EAF6EF', color: '#1E6B3E', fontWeight: 600 } : { background: '#FDE2E4', color: '#9B1C1C', fontWeight: 600 }}
      >
        {children}
      </div>
    </section>
  );
}

export function Stars({ n, size = 15 }: { n: number; size?: number }) {
  const r = Math.round(n);
  return (
    <span className="stars" style={{ fontSize: size }} aria-label={`${n.toFixed(1)} de 5`}>
      {'★★★★★'.slice(0, r)}
      <span style={{ color: '#d5dce6' }}>{'★★★★★'.slice(r)}</span>
    </span>
  );
}

/** Botón dentro de un form de server action con campos ocultos. */
export function ActBtn({
  action,
  fields,
  label,
  kind = '',
}: {
  action: (f: FormData) => Promise<void>;
  fields: Record<string, string>;
  label: string;
  kind?: '' | 'red' | 'ghost' | 'green';
}) {
  return (
    <form action={action}>
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button className={`btn-s ${kind}`} type="submit">
        {label}
      </button>
    </form>
  );
}

export function MonthCal({ busy, pending, month }: { busy: string[]; pending?: string[]; month?: Date }) {
  const base = month || new Date();
  const y = base.getFullYear();
  const m = base.getMonth();
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const today = new Date();
  const iso = (d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const cells: ReactNode[] = [];
  for (let i = 0; i < first; i++) cells.push(<div key={`b${i}`} className="d blank" />);
  for (let d = 1; d <= days; d++) {
    const k = iso(d);
    const cls = busy.includes(k) ? 'x' : pending?.includes(k) ? 'p' : '';
    const isToday = today.getFullYear() === y && today.getMonth() === m && today.getDate() === d;
    cells.push(
      <div key={k} className={`d ${cls}${isToday ? ' today' : ''}`}>
        {d}
      </div>,
    );
  }
  return (
    <div className="panel">
      <div className="row between">
        <h3 style={{ textTransform: 'capitalize' }}>{base.toLocaleDateString('es-PR', { month: 'long', year: 'numeric' })}</h3>
        <span className="sub">
          <span style={{ color: '#9B1C1C' }}>■</span> ocupado {pending && <><span style={{ color: '#8A5A00' }}>■</span> pendiente</>}
        </span>
      </div>
      <div className="cal">
        {['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((h, i) => (
          <div key={i} className="h">
            {h}
          </div>
        ))}
        {cells}
      </div>
    </div>
  );
}

/** Pestañas del panel de negocio (compartidas con las páginas Tienda, Recursos, Equipo, Anuncios). */
export const PANEL_TABS: { key: string; label: string; href?: string; badge?: number }[] = [
  { key: 'resumen', label: 'Resumen' },
  { key: 'estadisticas', label: 'Estadísticas', href: '/panel/estadisticas' },
  { key: 'ai', label: 'Pichea AI', href: '/panel/ai' },
  { key: 'ventas', label: 'Ventas', href: '/panel/ventas' },
  { key: 'reservas', label: 'Reservas' },
  { key: 'negocios', label: 'Negocios' },
  { key: 'pagina', label: 'Mi página', href: '/panel/pagina' },
  { key: 'portafolio', label: 'Portafolio', href: '/panel/portafolio' },
  { key: 'facturas', label: 'Facturas', href: '/panel/facturas' },
  { key: 'tienda', label: 'Tienda', href: '/panel/tienda' },
  { key: 'ofertas', label: 'Ofertas pagadas', href: '/panel/ofertas' },
  { key: 'cupones', label: 'Cupones' },
  { key: 'recursos', label: 'Recursos', href: '/panel/recursos' },
  { key: 'equipo', label: 'Equipo', href: '/panel/equipo' },
  ...(process.env.PICHEA_CONNECT_ENABLED === '1' ? [{ key:'connect', label:'Digital Business Cards', href:'/panel/connect' }] : []),
  { key: 'anuncios', label: 'Anuncios', href: '/panel/anuncios' },
  { key: 'resenas', label: 'Reseñas' },
  { key: 'reputacion', label: 'Centro de reputación', href: '/panel/reputacion' },
  { key: 'comunidad', label: 'Comunidad y turnos', href: '/panel/comunidad' },
  { key: 'mesas', label: 'Plano de mesas', href: '/panel/mesas' },
  { key: 'clientes', label: 'CRM de clientes', href: '/panel/clientes' },
  { key: 'recompensas', label: 'Recompensas', href: '/panel/recompensas' },
  { key: 'mensajes', label: 'Mensajes' },
  { key: 'eventos', label: 'Eventos' },
  { key: 'billetera', label: 'Billetera' },
  { key: 'plan', label: 'Plan' },
];
