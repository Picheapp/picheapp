import Link from 'next/link';
import { Empty, Notice, Sec } from '@/components/Dash';
import { Ic } from '@/components/connect/Overview';
import { db, money, requireSession } from '@/lib/auth';
import { BOARD_COLUMNS, fsmStats, JOB_STATUSES, mapsLink, prDay, prTime, shiftDay, STATUS_INFO, weekDays, type JobStatus } from '@/lib/fsm';
import { crewFor, crewName, ensureFsm, fieldListings, fsmAllowed, JOB_COLUMNS, type Job } from '@/lib/fsm-data';
import { assignJob, createJob, jobFromBooking } from '@/app/actions/fsm';
import PanelShell from '../PanelShell';
import JobFields from './JobFields';
import styles from './fsm.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Servicio en campo — Pichea', robots: { index: false, follow: false } };

type SP = { negocio?: string; vista?: string; dia?: string; tecnico?: string; estado?: string; ok?: string; error?: string };
const VIEWS = [
  ['ordenes', 'Órdenes de trabajo', 'receipt'],
  ['tablero', 'Tablero', 'chart'],
  ['calendario', 'Calendario', 'cal'],
  ['equipo', 'Despacho', 'team'],
] as const;

const ERRORS: Record<string, string> = {
  permiso: 'No tienes acceso a ese negocio o trabajo.',
  titulo: 'Escribe qué trabajo hay que hacer.',
  guardar: 'No se pudo guardar. Intenta otra vez.',
  db: 'Falta la conexión a la base de datos.',
  plan: 'Servicio en campo es parte de los planes Pro y Premium.',
};

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('es-PR', { timeZone: 'America/Puerto_Rico', weekday: 'short', day: 'numeric', month: 'short' });
const initials = (s: string) => s.replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || '?';
const isOpen = (j: Job) => j.status !== 'done' && j.status !== 'cancelled';

function StatusChip({ status }: { status: JobStatus }) {
  const info = STATUS_INFO[status];
  return (
    <span className={styles.chip} style={{ background: info.bg, color: info.fg }}>
      <i />
      {info.label}
    </span>
  );
}

function JobCard({ job, crew }: { job: Job; crew: { email: string; label: string }[] }) {
  return (
    <Link href={`/panel/servicio/${job.id}`} className={styles.job} prefetch={false}>
      <div className={styles.meta}>
        <small>#{job.number}</small>
        {job.priority === 'urgent' && <span className={`${styles.chip} ${styles.urgent}`}>Urgente</span>}
        {job.quote_status === 'accepted' && <span className={`${styles.chip} ${styles.okChip}`}>Cotización aceptada</span>}
      </div>
      <b>{job.title}</b>
      <small>{[job.customer_name, job.town].filter(Boolean).join(' · ') || 'Sin cliente'}</small>
      <small>
        {job.scheduled_at ? `${shortDate(job.scheduled_at)} · ${prTime(job.scheduled_at)}` : 'Sin fecha'} · {crewName(crew, job.assigned_email)}
      </small>
    </Link>
  );
}

export default async function FieldService({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/servicio');
  const { list, allField } = await fieldListings(se);
  const listing = list.find((l) => l.id === sp.negocio) ?? list[0];
  const view = VIEWS.some(([k]) => k === sp.vista) ? (sp.vista as string) : 'ordenes';
  const today = prDay(new Date());
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.dia || '') ? (sp.dia as string) : today;
  const allowed = listing ? fsmAllowed(se, listing) : false;
  const err = listing && allowed ? await ensureFsm() : null;
  const c = db();

  let jobs: Job[] = [];
  let crew: { email: string; label: string }[] = [];
  let requests: { id: string; date: string; note: string | null; user_email: string | null; status: string }[] = [];
  if (listing && c && allowed && !err) {
    const [j, cr, b] = await Promise.all([
      c.from('service_jobs').select(JOB_COLUMNS).eq('listing_id', listing.id).order('created_at', { ascending: false }).limit(500),
      crewFor(listing),
      c.from('bookings').select('id,date,note,user_email,status').eq('listing_id', listing.id).in('status', ['pending', 'confirmed']).gte('date', shiftDay(today, -7)).order('date').limit(30),
    ]);
    jobs = (j.data as unknown as Job[]) || [];
    crew = cr;
    const used = new Set(jobs.map((x) => x.booking_id).filter(Boolean));
    requests = ((b.data as typeof requests) || []).filter((r) => !used.has(r.id));
  }
  const tech = sp.tecnico ? sp.tecnico.toLowerCase() : '';
  const visible = tech ? jobs.filter((j) => (tech === 'sin' ? !j.assigned_email : j.assigned_email === tech)) : jobs;
  const st = fsmStats(jobs);
  const qs = (patch: Partial<SP>) => {
    const p = new URLSearchParams();
    const merged: SP = { negocio: listing?.id, vista: view, dia: sp.dia, tecnico: sp.tecnico, estado: sp.estado, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return `/panel/servicio?${p.toString()}`;
  };
  const okMsg = sp.ok ? 'Listo.' : null;
  const errMsg = sp.error ? ERRORS[sp.error] || sp.error : null;

  // Filtros de la lista de órdenes, como las vistas guardadas de Zoho.
  const FILTERS: { key: string; label: string; test: (j: Job) => boolean }[] = [
    { key: 'abiertos', label: 'Abiertos', test: isOpen },
    { key: 'hoy', label: 'Hoy', test: (j) => Boolean(j.scheduled_at && prDay(j.scheduled_at) === today && j.status !== 'cancelled') },
    { key: 'atrasados', label: 'Atrasados', test: (j) => Boolean(isOpen(j) && j.scheduled_at && prDay(j.scheduled_at) < today) },
    { key: 'porfacturar', label: 'Por facturar', test: (j) => j.status === 'done' && !j.invoice_id },
    ...JOB_STATUSES.map((s) => ({ key: s, label: STATUS_INFO[s].label, test: (j: Job) => j.status === s })),
    { key: 'todos', label: 'Todos', test: () => true },
  ];
  const filter = FILTERS.find((f) => f.key === sp.estado) ?? FILTERS[0];
  const rows = visible
    .filter(filter.test)
    .sort((a, b) => (isOpen(a) && isOpen(b) ? (a.scheduled_at || '9').localeCompare(b.scheduled_at || '9') : (b.created_at || '').localeCompare(a.created_at || '')));

  const kpis = [
    { label: 'Trabajos hoy', value: String(st.today), icon: 'cal', tone: 'blue', href: qs({ vista: 'equipo', dia: today }), note: 'Despacho del día' },
    { label: 'Abiertos', value: String(st.open), icon: 'receipt', tone: 'violet', href: qs({ vista: 'ordenes', estado: 'abiertos' }), note: `${st.byStatus.in_progress} en progreso` },
    { label: 'Atrasados', value: String(st.overdue), icon: 'bell', tone: 'red', href: qs({ vista: 'ordenes', estado: 'atrasados' }), note: 'Con fecha pasada', alert: st.overdue > 0 },
    { label: 'Sin asignar', value: String(st.unassigned), icon: 'team', tone: 'amber', href: qs({ vista: 'equipo' }), note: 'Esperan técnico', alert: st.unassigned > 0 },
    { label: 'Completados este mes', value: String(st.doneMonth), icon: 'check', tone: 'green', href: qs({ vista: 'ordenes', estado: 'done' }) },
    { label: 'Por facturar', value: String(st.toInvoice), icon: 'wallet', tone: 'red', href: qs({ vista: 'ordenes', estado: 'porfacturar' }), note: 'Completados sin factura', alert: st.toInvoice > 0 },
    { label: 'Cotizaciones aceptadas', value: st.winRate == null ? '—' : `${st.winRate}%`, icon: 'star', tone: 'amber', note: 'De las enviadas' },
    { label: 'Cotizado en abiertos', value: money(st.pipeline), icon: 'chart', tone: 'green', note: 'Enviadas o aceptadas' },
  ];

  return (
    <PanelShell se={se} tab="servicio" subtitle={listing ? `${listing.name} · órdenes de trabajo, despacho y agenda` : 'Órdenes de trabajo, despacho y agenda'} ok={okMsg} error={errMsg} empty={!listing}>
      {listing && (
        <>
          <div className={styles.toolbar}>
            <div className={styles.toolLeft}>
              {list.length > 1 && (
                <form action="/panel/servicio" method="get" className={styles.inline}>
                  <select name="negocio" defaultValue={listing.id} aria-label="Negocio">
                    {list.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className={styles.ghostBtn}>
                    Cambiar
                  </button>
                </form>
              )}
              {allowed && !err && (
                <nav className={styles.seg} aria-label="Vistas">
                  {VIEWS.map(([k, label, icon]) => (
                    <Link key={k} href={qs({ vista: k })} aria-current={view === k ? 'page' : undefined}>
                      <Ic n={icon} s={15} />
                      {label}
                    </Link>
                  ))}
                </nav>
              )}
              {allowed && !err && crew.length > 0 && (
                <form action="/panel/servicio" method="get" className={styles.inline}>
                  <input type="hidden" name="negocio" value={listing.id} />
                  <input type="hidden" name="vista" value={view} />
                  {sp.dia && <input type="hidden" name="dia" value={sp.dia} />}
                  {sp.estado && <input type="hidden" name="estado" value={sp.estado} />}
                  <select name="tecnico" defaultValue={tech} aria-label="Técnico">
                    <option value="">Todo el equipo</option>
                    <option value="sin">Sin asignar</option>
                    {crew.map((m) => (
                      <option key={m.email} value={m.email}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <button className={styles.ghostBtn} type="submit">
                    Ver
                  </button>
                </form>
              )}
            </div>
            {allowed && !err && (
              <a href="#nuevo" className={styles.newBtn}>
                <Ic n="plus" s={16} />
                Nuevo trabajo
              </a>
            )}
          </div>

          {!allField && <Notice>Tus negocios no están en una categoría de servicio en campo (plomería, electricidad, limpieza, aire, etc.), pero puedes usar esta sección igual.</Notice>}
          {err && <Notice kind="err">No se pudo preparar el servicio en campo: {err}</Notice>}

          {!allowed && (
            <div className={styles.upsell}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Servicio en campo es parte del plan Pro</h2>
              <p>
                Con el plan Pro o Premium, {listing.name} maneja aquí sus órdenes de trabajo, el calendario y el despacho de técnicos, la dirección con mapa, notas y fotos, cotizaciones y facturas.
              </p>
              <div className={styles.links}>
                <Link className={styles.newBtn} href="/panel?tab=plan">
                  Ver planes
                </Link>
                <Link className={styles.ghostBtn} href="/panel/areas">
                  Cambiar herramientas
                </Link>
              </div>
            </div>
          )}

          {allowed && !err && (
            <>
              <div className={styles.kpis}>
                {kpis.map((k) => {
                  const body = (
                    <>
                      <span className={styles.kpiTop}>
                        <Ic n={k.icon} s={16} />
                        {k.label}
                      </span>
                      <b>{k.value}</b>
                      {k.note && <small>{k.note}</small>}
                    </>
                  );
                  return k.href ? (
                    <Link key={k.label} href={k.href} className={styles.kpi} data-tone={k.tone} data-alert={k.alert || undefined}>
                      {body}
                    </Link>
                  ) : (
                    <div key={k.label} className={styles.kpi} data-tone={k.tone}>
                      {body}
                    </div>
                  );
                })}
              </div>

              {view === 'ordenes' && (
                <Sec title="Órdenes de trabajo" right={<span className="sub">{rows.length} de {jobs.length}</span>}>
                  <nav className={styles.filters} aria-label="Filtrar por estado">
                    {FILTERS.map((f) => (
                      <Link key={f.key} href={qs({ vista: 'ordenes', estado: f.key })} aria-current={filter.key === f.key ? 'page' : undefined}>
                        {f.label}
                        <em>{visible.filter(f.test).length}</em>
                      </Link>
                    ))}
                  </nav>
                  {jobs.length === 0 ? (
                    <Empty>Todavía no tienes trabajos. Crea el primero abajo o convierte una solicitud de Pichea.</Empty>
                  ) : rows.length === 0 ? (
                    <div className={styles.empty}>No hay trabajos en este filtro.</div>
                  ) : (
                    <div className={styles.table} role="table" aria-label="Órdenes de trabajo">
                      <div className={styles.th} role="row">
                        <span role="columnheader">Núm.</span>
                        <span role="columnheader">Trabajo y cliente</span>
                        <span role="columnheader">Estado</span>
                        <span role="columnheader">Fecha</span>
                        <span role="columnheader">Técnico</span>
                        <span role="columnheader" style={{ textAlign: 'right' }}>
                          Cotización
                        </span>
                      </div>
                      {rows.slice(0, 200).map((j) => (
                        <Link key={j.id} href={`/panel/servicio/${j.id}`} className={styles.tr} role="row" prefetch={false}>
                          <span role="cell" className={styles.num}>
                            #{j.number}
                          </span>
                          <span role="cell" className={styles.two}>
                            <strong>
                              {j.title}
                              {j.priority === 'urgent' && (
                                <>
                                  {' '}
                                  <span className={`${styles.chip} ${styles.urgent}`}>Urgente</span>
                                </>
                              )}
                            </strong>
                            <small>{[j.customer_name, j.town].filter(Boolean).join(' · ') || 'Sin cliente'}</small>
                          </span>
                          <span role="cell">
                            <StatusChip status={j.status} />
                          </span>
                          <span role="cell" className={styles.two}>
                            <strong style={{ fontWeight: 650 }}>{j.scheduled_at ? shortDate(j.scheduled_at) : 'Sin fecha'}</strong>
                            {j.scheduled_at && <small>{prTime(j.scheduled_at)}</small>}
                          </span>
                          <span role="cell" className={styles.two}>
                            <small style={{ color: j.assigned_email ? undefined : '#b45309', fontWeight: 650 }}>{crewName(crew, j.assigned_email)}</small>
                          </span>
                          <span role="cell" className={styles.money}>
                            {j.quote_total != null ? money(j.quote_total) : '—'}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </Sec>
              )}

              {view === 'tablero' && (
                <Sec title="Tablero por estado">
                  {jobs.length === 0 ? (
                    <Empty>Todavía no tienes trabajos. Crea el primero abajo o convierte una solicitud de Pichea.</Empty>
                  ) : (
                    <div className={styles.board}>
                      {BOARD_COLUMNS.map((status: JobStatus) => {
                        const items = visible
                          .filter((j) => j.status === status)
                          .sort((a, b) => (a.scheduled_at || '9').localeCompare(b.scheduled_at || '9'))
                          .slice(0, status === 'done' ? 12 : 100);
                        const info = STATUS_INFO[status];
                        return (
                          <div key={status} className={styles.col} style={{ ['--tone' as string]: info.fg }}>
                            <div className={styles.colHead}>
                              <span>{info.short}</span>
                              <em style={{ background: info.bg, color: info.fg }}>{st.byStatus[status]}</em>
                            </div>
                            {items.length ? items.map((j) => <JobCard key={j.id} job={j} crew={crew} />) : <div className={styles.empty}>Nada aquí.</div>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Sec>
              )}

              {view === 'calendario' &&
                (() => {
                  const days = weekDays(day);
                  const unscheduled = visible.filter((j) => !j.scheduled_at && isOpen(j));
                  return (
                    <Sec title="Calendario">
                      <div className={styles.dateNav}>
                        <b>
                          {new Date(`${days[0]}T12:00:00Z`).toLocaleDateString('es-PR', { day: 'numeric', month: 'short' })} – {new Date(`${days[6]}T12:00:00Z`).toLocaleDateString('es-PR', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </b>
                        <div>
                          <Link className={styles.ghostBtn} href={qs({ dia: shiftDay(days[0], -7) })} aria-label="Semana anterior">
                            ←
                          </Link>
                          <Link className={styles.ghostBtn} href={qs({ dia: today })}>
                            Hoy
                          </Link>
                          <Link className={styles.ghostBtn} href={qs({ dia: shiftDay(days[0], 7) })} aria-label="Semana siguiente">
                            →
                          </Link>
                        </div>
                      </div>
                      <div className={styles.week}>
                        {days.map((d) => {
                          const items = visible.filter((j) => j.scheduled_at && prDay(j.scheduled_at) === d && j.status !== 'cancelled').sort((a, b) => (a.scheduled_at as string).localeCompare(b.scheduled_at as string));
                          const date = new Date(`${d}T12:00:00Z`);
                          return (
                            <div key={d} className={`${styles.day} ${d === today ? styles.today : ''}`}>
                              <Link href={qs({ vista: 'equipo', dia: d })} className={styles.dayHead} title="Ver despacho de este día">
                                <span>{date.toLocaleDateString('es-PR', { weekday: 'short', timeZone: 'UTC' })}</span>
                                <b>{date.getUTCDate()}</b>
                              </Link>
                              {items.map((j) => (
                                <Link key={j.id} href={`/panel/servicio/${j.id}`} className={styles.slot} style={{ borderLeftColor: STATUS_INFO[j.status].fg }} prefetch={false}>
                                  <b>
                                    {prTime(j.scheduled_at as string)} · {j.title}
                                  </b>
                                  <span>{[j.town, crewName(crew, j.assigned_email)].filter(Boolean).join(' · ')}</span>
                                </Link>
                              ))}
                            </div>
                          );
                        })}
                      </div>
                      {unscheduled.length > 0 && (
                        <>
                          <h3 className={styles.subHead}>Sin fecha ({unscheduled.length})</h3>
                          <div className={styles.crew}>
                            {unscheduled.slice(0, 30).map((j) => (
                              <JobCard key={j.id} job={j} crew={crew} />
                            ))}
                          </div>
                        </>
                      )}
                    </Sec>
                  );
                })()}

              {view === 'equipo' &&
                (() => {
                  const dayJobs = jobs.filter((j) => j.scheduled_at && prDay(j.scheduled_at) === day && j.status !== 'cancelled').sort((a, b) => (a.scheduled_at as string).localeCompare(b.scheduled_at as string));
                  const groups: { key: string; label: string; items: Job[] }[] = crew.map((m) => ({ key: m.email, label: m.label, items: dayJobs.filter((j) => j.assigned_email === m.email) }));
                  const others = dayJobs.filter((j) => j.assigned_email && !crew.some((m) => m.email === j.assigned_email));
                  if (others.length) groups.push({ key: 'otros', label: 'Otras personas', items: others });
                  const unassigned = jobs.filter((j) => !j.assigned_email && isOpen(j));
                  const back = qs({});
                  return (
                    <Sec title="Despacho del día">
                      <div className={styles.dateNav}>
                        <b>{new Date(`${day}T12:00:00Z`).toLocaleDateString('es-PR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}</b>
                        <div>
                          <Link className={styles.ghostBtn} href={qs({ dia: shiftDay(day, -1) })} aria-label="Día anterior">
                            ←
                          </Link>
                          <Link className={styles.ghostBtn} href={qs({ dia: today })}>
                            Hoy
                          </Link>
                          <Link className={styles.ghostBtn} href={qs({ dia: shiftDay(day, 1) })} aria-label="Día siguiente">
                            →
                          </Link>
                        </div>
                      </div>
                      {crew.length === 0 && <Empty cta={{ href: '/panel/equipo', label: 'Añadir técnicos' }}>Añade a tus técnicos en Equipo para repartirles los trabajos.</Empty>}
                      <div className={styles.crew}>
                        {groups.map((g) => {
                          const stops = g.items.filter((j) => j.address || j.town);
                          const route = stops.length > 1 ? `https://www.google.com/maps/dir/${stops.map((j) => encodeURIComponent([j.address, j.town, 'Puerto Rico'].filter(Boolean).join(', '))).join('/')}` : stops[0] ? mapsLink(stops[0].address, stops[0].town, stops[0].lat, stops[0].lng) : null;
                          return (
                            <div key={g.key} className={styles.crewCard}>
                              <div className={styles.crewHead}>
                                <span className={styles.avatar}>{initials(g.label)}</span>
                                <div>
                                  <strong>{g.label}</strong>
                                  <small>
                                    {g.items.length} trabajo{g.items.length === 1 ? '' : 's'} este día
                                  </small>
                                </div>
                              </div>
                              {g.items.length === 0 && <div className={styles.empty}>Libre este día.</div>}
                              {g.items.map((j, i) => (
                                <Link key={j.id} href={`/panel/servicio/${j.id}`} className={styles.stop} prefetch={false}>
                                  <span className={styles.stopN}>{i + 1}</span>
                                  <span>
                                    <b>
                                      {prTime(j.scheduled_at as string)} · {j.title}
                                    </b>
                                    <small>
                                      {[j.customer_name, j.address, j.town].filter(Boolean).join(' · ')} · {STATUS_INFO[j.status].label}
                                    </small>
                                  </span>
                                </Link>
                              ))}
                              {route && (
                                <a className={styles.ghostBtn} href={route} target="_blank" rel="noopener">
                                  Ver ruta en el mapa
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <h3 className={styles.subHead}>Sin asignar ({unassigned.length})</h3>
                      {unassigned.length === 0 ? (
                        <div className={styles.empty}>Todos los trabajos abiertos tienen técnico.</div>
                      ) : (
                        <div className={styles.list}>
                          {unassigned.slice(0, 40).map((j) => (
                            <div key={j.id} className={styles.listRow}>
                              <Link href={`/panel/servicio/${j.id}`} prefetch={false}>
                                <b>
                                  #{j.number} · {j.title}
                                </b>
                                <small>
                                  {[j.customer_name, j.town].filter(Boolean).join(' · ')} · {j.scheduled_at ? `${shortDate(j.scheduled_at)} ${prTime(j.scheduled_at)}` : 'sin fecha'}
                                </small>
                              </Link>
                              {crew.length > 0 && (
                                <form action={assignJob} className={styles.assign}>
                                  <input type="hidden" name="id" value={j.id} />
                                  <input type="hidden" name="back" value={back} />
                                  <select name="assigned_email" aria-label={`Técnico para el trabajo ${j.number}`} defaultValue="">
                                    <option value="" disabled>
                                      Escoge técnico
                                    </option>
                                    {crew.map((m) => (
                                      <option key={m.email} value={m.email}>
                                        {m.label}
                                      </option>
                                    ))}
                                  </select>
                                  <button className="btn-s" type="submit">
                                    Asignar
                                  </button>
                                </form>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </Sec>
                  );
                })()}

              {requests.length > 0 && (
                <Sec title="Solicitudes de clientes en Pichea" right={<span className="sub">{requests.length} por convertir</span>}>
                  <div className={styles.list}>
                    {requests.map((r) => (
                      <div key={r.id} className={styles.listRow}>
                        <div style={{ minWidth: 0 }}>
                          <b>{r.note || 'Solicitud de servicio'}</b>
                          <small>
                            {new Date(`${r.date}T12:00:00Z`).toLocaleDateString('es-PR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })} · {r.user_email || 'Cliente de Pichea'} · {r.status === 'confirmed' ? 'Confirmada' : 'Pendiente'}
                          </small>
                        </div>
                        <form action={jobFromBooking} style={{ margin: 0 }}>
                          <input type="hidden" name="booking_id" value={r.id} />
                          <button className="btn-s" type="submit">
                            Convertir en trabajo
                          </button>
                        </form>
                      </div>
                    ))}
                  </div>
                </Sec>
              )}

              <Sec title="Nuevo trabajo" last>
                <form action={createJob} className="form" id="nuevo" style={{ scrollMarginTop: 100 }}>
                  <input type="hidden" name="listing_id" value={listing.id} />
                  <JobFields crew={crew} idPrefix="nuevo" />
                  <button className="cta" type="submit">
                    Crear trabajo
                  </button>
                </form>
              </Sec>
            </>
          )}
        </>
      )}
    </PanelShell>
  );
}
