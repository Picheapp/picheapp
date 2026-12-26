import Link from 'next/link';
import { Empty, Notice, Sec } from '@/components/Dash';
import { db, money, requireSession } from '@/lib/auth';
import { BOARD_COLUMNS, fsmStats, mapsLink, prDay, prTime, shiftDay, STATUS_INFO, weekDays, type JobStatus } from '@/lib/fsm';
import { crewFor, crewName, ensureFsm, fieldListings, fsmAllowed, JOB_COLUMNS, type Job } from '@/lib/fsm-data';
import { assignJob, createJob, jobFromBooking } from '@/app/actions/fsm';
import PanelShell from '../PanelShell';
import JobFields from './JobFields';
import styles from './fsm.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Servicio en campo — Pichea', robots: { index: false, follow: false } };

type SP = { negocio?: string; vista?: string; dia?: string; tecnico?: string; ok?: string; error?: string };
const VIEWS = [
  ['tablero', 'Tablero'],
  ['calendario', 'Calendario'],
  ['equipo', 'Despacho del día'],
] as const;

const ERRORS: Record<string, string> = {
  permiso: 'No tienes acceso a ese negocio o trabajo.',
  titulo: 'Escribe qué trabajo hay que hacer.',
  guardar: 'No se pudo guardar. Intenta otra vez.',
  db: 'Falta la conexión a la base de datos.',
  plan: 'Servicio en campo es parte de los planes Pro y Premium.',
};

function JobCard({ job, crew }: { job: Job; crew: { email: string; label: string }[] }) {
  return (
    <Link href={`/panel/servicio/${job.id}`} className={styles.job} prefetch={false}>
      <div className={styles.meta}>
        <small>#{job.number}</small>
        {job.priority === 'urgent' && <span className={`${styles.chip} ${styles.urgent}`}>Urgente</span>}
        {job.quote_status === 'accepted' && <span className={styles.chip} style={{ background: '#EAF6EF', color: '#1E6B3E' }}>Cotización aceptada</span>}
      </div>
      <b>{job.title}</b>
      <small>{[job.customer_name, job.town].filter(Boolean).join(' · ') || 'Sin cliente'}</small>
      <small>
        {job.scheduled_at ? `${new Date(job.scheduled_at).toLocaleDateString('es-PR', { timeZone: 'America/Puerto_Rico', weekday: 'short', day: 'numeric', month: 'short' })} · ${prTime(job.scheduled_at)}` : 'Sin fecha'} · {crewName(crew, job.assigned_email)}
      </small>
    </Link>
  );
}

export default async function FieldService({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/servicio');
  const { list, allField } = await fieldListings(se);
  const listing = list.find((l) => l.id === sp.negocio) ?? list[0];
  const view = VIEWS.some(([k]) => k === sp.vista) ? (sp.vista as string) : 'tablero';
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
    const merged: SP = { negocio: listing?.id, vista: view, dia: sp.dia, tecnico: sp.tecnico, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return `/panel/servicio?${p.toString()}`;
  };
  const okMsg = sp.ok ? 'Listo.' : null;
  const errMsg = sp.error ? ERRORS[sp.error] || sp.error : null;

  return (
    <PanelShell se={se} tab="servicio" subtitle="Trabajos, agenda y equipo en la calle" ok={okMsg} error={errMsg} empty={!listing}>
      {listing && (
        <>
          <Sec>
            <div className={styles.hero}>
              <div>
                <span className={styles.kicker}>SERVICIO EN CAMPO</span>
                <h1>{listing.name}</h1>
                <p>Órdenes de trabajo, calendario, técnicos, cotizaciones y facturas en un solo lugar.</p>
              </div>
              <div className={styles.heroActions}>
                {list.length > 1 && (
                  <form action="/panel/servicio" method="get" className={styles.select}>
                    <label htmlFor="fsm-negocio">Negocio</label>
                    <select id="fsm-negocio" name="negocio" defaultValue={listing.id}>
                      {list.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className="btn-s ghost">
                      Cambiar
                    </button>
                  </form>
                )}
                {allowed && (
                  <a href="#nuevo" className={styles.newBtn}>
                    + Nuevo trabajo
                  </a>
                )}
              </div>
            </div>
          </Sec>

          {!allField && (
            <Notice>Tus negocios no están en una categoría de servicio en campo (plomería, electricidad, limpieza, aire, etc.), pero puedes usar esta sección igual.</Notice>
          )}
          {err && <Notice kind="err">No se pudo preparar el servicio en campo: {err}</Notice>}

          {!allowed && (
            <Sec title="Servicio en campo es parte del plan Pro" last>
              <div className={styles.card}>
                <p style={{ margin: 0 }}>
                  Con el plan Pro o Premium, {listing.name} maneja aquí sus trabajos, el calendario y el despacho de técnicos, la dirección con mapa, notas y fotos, cotizaciones y facturas.
                </p>
                <div className={styles.links}>
                  <Link className={styles.newBtn} href="/panel?tab=plan">
                    Ver planes
                  </Link>
                  <Link className="btn-s ghost" href="/panel/areas">
                    Cambiar herramientas
                  </Link>
                </div>
              </div>
            </Sec>
          )}

          {allowed && !err && (
            <>
              <Sec>
                <div className={styles.kpis}>
                  <div className={styles.kpi}>
                    <small>Hoy</small>
                    <b>{st.today}</b>
                  </div>
                  <div className={styles.kpi}>
                    <small>Abiertos</small>
                    <b>{st.open}</b>
                  </div>
                  <div className={`${styles.kpi} ${st.overdue ? styles.alert : ''}`}>
                    <small>Atrasados</small>
                    <b>{st.overdue}</b>
                  </div>
                  <div className={`${styles.kpi} ${st.unassigned ? styles.alert : ''}`}>
                    <small>Sin asignar</small>
                    <b>{st.unassigned}</b>
                  </div>
                  <div className={styles.kpi}>
                    <small>Completados este mes</small>
                    <b>{st.doneMonth}</b>
                  </div>
                  <div className={`${styles.kpi} ${st.toInvoice ? styles.alert : ''}`}>
                    <small>Por facturar</small>
                    <b>{st.toInvoice}</b>
                  </div>
                  <div className={styles.kpi}>
                    <small>Cotizaciones aceptadas</small>
                    <b>{st.winRate == null ? '—' : `${st.winRate}%`}</b>
                  </div>
                  <div className={styles.kpi}>
                    <small>Cotizado en trabajos abiertos</small>
                    <b>{money(st.pipeline)}</b>
                  </div>
                </div>
              </Sec>

              <Sec
                title="Trabajos"
                right={
                  crew.length > 0 ? (
                    <form action="/panel/servicio" method="get" className="row gap-8">
                      <input type="hidden" name="negocio" value={listing.id} />
                      <input type="hidden" name="vista" value={view} />
                      {sp.dia && <input type="hidden" name="dia" value={sp.dia} />}
                      <select name="tecnico" defaultValue={tech} aria-label="Técnico" style={{ minHeight: 34, borderRadius: 8 }}>
                        <option value="">Todo el equipo</option>
                        <option value="sin">Sin asignar</option>
                        {crew.map((m) => (
                          <option key={m.email} value={m.email}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                      <button className="btn-s ghost" type="submit">
                        Ver
                      </button>
                    </form>
                  ) : undefined
                }
              >
                <nav className={styles.views} aria-label="Vistas">
                  {VIEWS.map(([k, label]) => (
                    <Link key={k} href={qs({ vista: k })} className={`pill-btn${view === k ? ' on' : ''}`} aria-current={view === k ? 'page' : undefined} style={{ display: 'inline-flex', alignItems: 'center' }}>
                      {label}
                    </Link>
                  ))}
                </nav>
              </Sec>

              {view === 'tablero' && (
                <Sec>
                  {jobs.length === 0 ? (
                    <Empty>Todavía no tienes trabajos. Crea el primero abajo o convierte una reserva.</Empty>
                  ) : (
                    <div className={styles.board}>
                      {BOARD_COLUMNS.map((status: JobStatus) => {
                        const items = visible
                          .filter((j) => j.status === status)
                          .sort((a, b) => (a.scheduled_at || '9').localeCompare(b.scheduled_at || '9'))
                          .slice(0, status === 'done' ? 12 : 100);
                        const info = STATUS_INFO[status];
                        return (
                          <div key={status} className={styles.col}>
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

              {view === 'calendario' && (() => {
                const days = weekDays(day);
                const unscheduled = visible.filter((j) => !j.scheduled_at && j.status !== 'done' && j.status !== 'cancelled');
                return (
                  <Sec>
                    <div className={styles.weekNav}>
                      <Link className="btn-s ghost" href={qs({ dia: shiftDay(days[0], -7) })}>
                        ← Semana anterior
                      </Link>
                      <b>
                        {new Date(`${days[0]}T12:00:00Z`).toLocaleDateString('es-PR', { day: 'numeric', month: 'short' })} – {new Date(`${days[6]}T12:00:00Z`).toLocaleDateString('es-PR', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </b>
                      <div className="row gap-8">
                        <Link className="btn-s ghost" href={qs({ dia: today })}>
                          Hoy
                        </Link>
                        <Link className="btn-s ghost" href={qs({ dia: shiftDay(days[0], 7) })}>
                          Semana siguiente →
                        </Link>
                      </div>
                    </div>
                    <div className={styles.week}>
                      {days.map((d) => {
                        const items = visible.filter((j) => j.scheduled_at && prDay(j.scheduled_at) === d && j.status !== 'cancelled').sort((a, b) => (a.scheduled_at as string).localeCompare(b.scheduled_at as string));
                        return (
                          <div key={d} className={`${styles.day} ${d === today ? styles.today : ''}`}>
                            <Link href={qs({ vista: 'equipo', dia: d })} className={styles.dayHead} style={{ textDecoration: 'none', color: 'inherit' }}>
                              {new Date(`${d}T12:00:00Z`).toLocaleDateString('es-PR', { weekday: 'short', day: 'numeric' })}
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
                        <h3 style={{ margin: '14px 0 8px', fontSize: 15 }}>Sin fecha ({unscheduled.length})</h3>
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

              {view === 'equipo' && (() => {
                const dayJobs = jobs.filter((j) => j.scheduled_at && prDay(j.scheduled_at) === day && j.status !== 'cancelled').sort((a, b) => (a.scheduled_at as string).localeCompare(b.scheduled_at as string));
                const groups: { key: string; label: string; items: Job[] }[] = crew.map((m) => ({ key: m.email, label: m.label, items: dayJobs.filter((j) => j.assigned_email === m.email) }));
                const others = dayJobs.filter((j) => j.assigned_email && !crew.some((m) => m.email === j.assigned_email));
                if (others.length) groups.push({ key: 'otros', label: 'Otras personas', items: others });
                const unassigned = jobs.filter((j) => !j.assigned_email && j.status !== 'done' && j.status !== 'cancelled');
                const back = qs({});
                return (
                  <Sec>
                    <div className={styles.weekNav}>
                      <Link className="btn-s ghost" href={qs({ dia: shiftDay(day, -1) })}>
                        ← Día anterior
                      </Link>
                      <b style={{ textTransform: 'capitalize' }}>{new Date(`${day}T12:00:00Z`).toLocaleDateString('es-PR', { weekday: 'long', day: 'numeric', month: 'long' })}</b>
                      <div className="row gap-8">
                        <Link className="btn-s ghost" href={qs({ dia: today })}>
                          Hoy
                        </Link>
                        <Link className="btn-s ghost" href={qs({ dia: shiftDay(day, 1) })}>
                          Día siguiente →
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
                              <b>{g.label}</b>
                              <span className="sub">{g.items.length} trabajo{g.items.length === 1 ? '' : 's'}</span>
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
                              <a className="btn-s ghost" href={route} target="_blank" rel="noopener">
                                Ver ruta en el mapa
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <h3 style={{ margin: '16px 0 8px', fontSize: 15 }}>Sin asignar ({unassigned.length})</h3>
                    {unassigned.length === 0 ? (
                      <div className={styles.empty}>Todos los trabajos abiertos tienen técnico.</div>
                    ) : (
                      <div className={styles.requests}>
                        {unassigned.slice(0, 40).map((j) => (
                          <div key={j.id} className={styles.request}>
                            <Link href={`/panel/servicio/${j.id}`} style={{ color: 'inherit', textDecoration: 'none', minWidth: 0 }} prefetch={false}>
                              <b>
                                #{j.number} · {j.title}
                              </b>
                              <small>
                                {[j.customer_name, j.town].filter(Boolean).join(' · ')} · {j.scheduled_at ? `${prDay(j.scheduled_at)} ${prTime(j.scheduled_at)}` : 'sin fecha'}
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
                <Sec title="Solicitudes de clientes en Pichea">
                  <div className={styles.requests}>
                    {requests.map((r) => (
                      <div key={r.id} className={styles.request}>
                        <div style={{ minWidth: 0 }}>
                          <b>{r.note || 'Solicitud de servicio'}</b>
                          <small>
                            {new Date(`${r.date}T12:00:00Z`).toLocaleDateString('es-PR', { weekday: 'short', day: 'numeric', month: 'short' })} · {r.user_email || 'Cliente de Pichea'} · {r.status === 'confirmed' ? 'Confirmada' : 'Pendiente'}
                          </small>
                        </div>
                        <form action={jobFromBooking}>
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
                <form action={createJob} className="form panel" id="nuevo">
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
