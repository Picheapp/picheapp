import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Notice, Sec } from '@/components/Dash';
import { db, fdate, money, requireSession } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { cleanItems, JOB_STATUSES, mapsLink, onMyWayText, osmEmbed, prTime, quoteTotals, STATUS_INFO, waNumber } from '@/lib/fsm';
import { crewFor, crewName, ensureFsm, JOB_COLUMNS, managedListings, type Job, type JobNote } from '@/lib/fsm-data';
import { townCoords } from '@/lib/towns';
import { addJobNote, invoiceFromJob, saveJobPoint, saveQuote, setJobStatus, setQuoteStatus, updateJob } from '@/app/actions/fsm';
import InvoiceEditor from '../../facturas/InvoiceEditor';
import PanelShell from '../../PanelShell';
import HereButton from '../HereButton';
import JobFields from '../JobFields';
import styles from '../fsm.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Trabajo — Servicio en campo — Pichea', robots: { index: false, follow: false } };

const OK: Record<string, string> = {
  creado: 'Trabajo creado.',
  guardado: 'Cambios guardados.',
  nota: 'Nota guardada.',
  cotizacion: 'Cotización guardada.',
  factura: 'La factura está en Facturas, lista para enviar.',
  ubicacion: 'Ubicación guardada.',
};
const ERR: Record<string, string> = {
  titulo: 'Escribe qué trabajo hay que hacer.',
  nota: 'Escribe una nota o añade una foto.',
  foto: 'La foto debe ser una imagen de menos de 6 MB.',
  cotizacion: 'Añade al menos una línea con descripción.',
  sinlineas: 'Primero guarda la cotización con sus líneas.',
  cliente: 'Escribe el nombre del cliente antes de facturar.',
  factura: 'No se pudo crear la factura. Intenta otra vez.',
  ubicacion: 'No se pudo leer la ubicación.',
  estado: 'Ese estado no existe.',
};
const QUOTE_LABEL: Record<string, string> = { none: 'Sin cotización', draft: 'Borrador', sent: 'Enviada al cliente', accepted: 'Aceptada', rejected: 'Rechazada' };

export default async function JobPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const se = await requireSession(`/panel/servicio/${id}`);
  const err = await ensureFsm();
  const c = db();
  if (err || !c) {
    return (
      <PanelShell se={se} tab="servicio" subtitle="Servicio en campo">
        <Notice kind="err">No se pudo abrir el trabajo: {err || 'falta la base de datos'}</Notice>
      </PanelShell>
    );
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await c.from('service_jobs').select(JOB_COLUMNS).eq('id', id).maybeSingle();
  const job = data as unknown as Job | null;
  if (!job || !(await canManage(job.listing_id, se))) notFound();

  const listings = await managedListings(se);
  const listing = listings.find((l) => l.id === job.listing_id) ?? { id: job.listing_id, name: 'Tu negocio', owner_id: null, category: null, type: null, town: null, phone: null };
  const [notesRes, crew, svc, inv] = await Promise.all([
    c.from('service_job_notes').select('id,job_id,kind,body,photo_url,author_email,created_at').eq('job_id', id).order('created_at', { ascending: false }).limit(200),
    crewFor(listing),
    c.from('listings').select('services').eq('id', job.listing_id).maybeSingle(),
    job.invoice_id ? c.from('invoices').select('code,number,status,total').eq('id', job.invoice_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const notes = (notesRes.data as JobNote[]) || [];
  const services = (((svc.data as { services?: { name: string; price: number | null }[] } | null)?.services) || []).slice(0, 30);
  const invoice = inv.data as { code: string; number: number; status: string; total: number } | null;
  const items = cleanItems(job.quote_items);
  const totals = quoteTotals(items, job.quote_tax_pct);
  const info = STATUS_INFO[job.status];
  const order = ['new', 'scheduled', 'en_route', 'in_progress', 'done'];
  const pos = order.indexOf(job.status);

  const exact = job.lat != null && job.lng != null;
  const approx = !exact && job.town ? townCoords(job.town) : null;
  const point = exact ? ([job.lat, job.lng] as [number, number]) : approx;
  const directions = job.address || job.town || exact ? mapsLink(job.address, job.town, job.lat, job.lng) : null;
  const phone = waNumber(job.customer_phone);
  const eta = job.scheduled_at ? prTime(job.scheduled_at) : undefined;
  const wayMsg = encodeURIComponent(onMyWayText(listing.name, job.customer_name || 'cliente', job.status === 'scheduled' || job.status === 'new' ? eta : undefined));
  const quoteMsg = encodeURIComponent(
    `Hola ${job.customer_name || ''}, le escribe ${listing.name}. Cotización para "${job.title}":\n${items.map((x) => `• ${x.name} (${x.qty} × $${x.price.toFixed(2)})`).join('\n')}\nTotal con IVU: $${totals.total.toFixed(2)}.\n¿Le parece bien para programar el trabajo?`,
  );

  return (
    <PanelShell se={se} tab="servicio" subtitle="Servicio en campo" ok={sp.ok ? OK[sp.ok] || 'Listo.' : null} error={sp.error ? ERR[sp.error] || 'No se pudo completar.' : null}>
      <Sec>
        <p style={{ margin: '0 0 8px' }}>
          <Link href={`/panel/servicio?negocio=${encodeURIComponent(job.listing_id)}`}>← Todos los trabajos</Link>
        </p>
        <div className={styles.hero}>
          <div>
            <span className={styles.kicker}>
              TRABAJO #{job.number} · {listing.name.toUpperCase()}
            </span>
            <h1>{job.title}</h1>
            <p>
              <span className={styles.chip} style={{ background: info.bg, color: info.fg }}>
                {info.label}
              </span>{' '}
              {job.priority === 'urgent' && <span className={`${styles.chip} ${styles.urgent}`}>Urgente</span>}{' '}
              {job.scheduled_at ? `${fdate(job.scheduled_at, { weekday: 'long', day: 'numeric', month: 'long' })} · ${prTime(job.scheduled_at)}` : 'Sin fecha'} · {crewName(crew, job.assigned_email)}
            </p>
          </div>
        </div>
      </Sec>

      <Sec title="Estado">
        <div className={styles.card}>
          <div className={styles.steps} aria-label="Progreso">
            {order.map((sKey, i) => (
              <span key={sKey} className={`${styles.step} ${job.status === sKey ? styles.on : pos > i && job.status !== 'cancelled' ? styles.past : ''}`}>
                {STATUS_INFO[sKey as keyof typeof STATUS_INFO].label}
              </span>
            ))}
            {job.status === 'cancelled' && <span className={`${styles.step} ${styles.on}`}>Cancelado</span>}
          </div>
          <div className={styles.statusBar}>
            {info.next && (
              <form action={setJobStatus}>
                <input type="hidden" name="id" value={job.id} />
                <input type="hidden" name="status" value={info.next} />
                <button className={styles.primary} type="submit">
                  {info.action}
                </button>
              </form>
            )}
            {(job.status === 'en_route' || job.status === 'scheduled') && phone && (
              <a className="btn-s ghost" href={`https://wa.me/${phone}?text=${wayMsg}`} target="_blank" rel="noopener">
                Avisar por WhatsApp que vamos en camino
              </a>
            )}
            <form action={setJobStatus} className="row gap-8">
              <input type="hidden" name="id" value={job.id} />
              <select name="status" defaultValue={job.status} aria-label="Cambiar estado" style={{ minHeight: 36, borderRadius: 8 }}>
                {JOB_STATUSES.map((sKey) => (
                  <option key={sKey} value={sKey}>
                    {STATUS_INFO[sKey].label}
                  </option>
                ))}
              </select>
              <button className="btn-s ghost" type="submit">
                Cambiar
              </button>
            </form>
          </div>
          {job.status === 'done' && !job.invoice_id && (
            <p className="sub" style={{ margin: 0 }}>
              Trabajo completado. Si ya tiene cotización, crea la factura abajo.
            </p>
          )}
        </div>
      </Sec>

      <Sec title="Cliente y lugar">
        <div className={styles.grid2}>
          <div className={styles.card}>
            <h3>{job.customer_name || 'Cliente sin nombre'}</h3>
            {job.customer_phone && <div>{job.customer_phone}</div>}
            {job.customer_email && <div>{job.customer_email}</div>}
            <div>{[job.address, job.town].filter(Boolean).join(', ') || 'Sin dirección'}</div>
            <div className={styles.links}>
              {job.customer_phone && (
                <a className="btn-s ghost" href={`tel:${job.customer_phone.replace(/[^\d+]/g, '')}`}>
                  Llamar
                </a>
              )}
              {phone && (
                <a className="btn-s ghost" href={`https://wa.me/${phone}`} target="_blank" rel="noopener">
                  WhatsApp
                </a>
              )}
              {directions && (
                <a className="btn-s" href={directions} target="_blank" rel="noopener">
                  Cómo llegar
                </a>
              )}
            </div>
            {job.description && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{job.description}</p>}
          </div>
          <div className={styles.card}>
            {point ? (
              <>
                <iframe className={styles.map} title="Mapa del trabajo" src={osmEmbed(point[0], point[1])} loading="lazy" />
                <small className="sub">{exact ? 'Ubicación exacta.' : `Ubicación aproximada: centro de ${job.town}.`}</small>
              </>
            ) : (
              <p className="sub" style={{ margin: 0 }}>
                Añade el pueblo para ver el mapa, o guarda la ubicación exacta cuando estés en el lugar.
              </p>
            )}
            <HereButton id={job.id} action={saveJobPoint} />
          </div>
        </div>
      </Sec>

      <Sec title="Cotización">
        <div className={styles.card} id="cotizacion">
          <div className="row gap-8" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <b>{QUOTE_LABEL[job.quote_status] || job.quote_status}</b>
            {job.quote_total != null && <b>{money(job.quote_total)}</b>}
          </div>
          <form action={saveQuote} className="form" style={{ display: 'grid', gap: 10 }}>
            <input type="hidden" name="id" value={job.id} />
            <InvoiceEditor services={services} initial={items} initialTax={Number(job.quote_tax_pct)} />
            <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
              <button className="btn-s" type="submit" name="quote_status" value="draft">
                Guardar borrador
              </button>
              <button className="btn-s green" type="submit" name="quote_status" value="sent">
                Guardar y marcar como enviada
              </button>
            </div>
          </form>
          {items.length > 0 && (
            <div className={styles.links}>
              {phone && (
                <a className="btn-s ghost" href={`https://wa.me/${phone}?text=${quoteMsg}`} target="_blank" rel="noopener">
                  Enviar cotización por WhatsApp
                </a>
              )}
              {job.customer_email && (
                <a className="btn-s ghost" href={`mailto:${job.customer_email}?subject=${encodeURIComponent(`Cotización: ${job.title}`)}&body=${quoteMsg}`}>
                  Enviar por email
                </a>
              )}
              {job.quote_status !== 'accepted' && (
                <form action={setQuoteStatus}>
                  <input type="hidden" name="id" value={job.id} />
                  <input type="hidden" name="quote_status" value="accepted" />
                  <button className="btn-s green" type="submit">
                    El cliente la aceptó
                  </button>
                </form>
              )}
              {job.quote_status !== 'rejected' && (
                <form action={setQuoteStatus}>
                  <input type="hidden" name="id" value={job.id} />
                  <input type="hidden" name="quote_status" value="rejected" />
                  <button className="btn-s red" type="submit">
                    La rechazó
                  </button>
                </form>
              )}
            </div>
          )}
          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
            {invoice ? (
              <div className="row gap-8" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                <span>
                  Factura #{invoice.number} · {money(invoice.total)} · {invoice.status === 'paid' ? 'Pagada' : invoice.status === 'void' ? 'Anulada' : invoice.status === 'draft' ? 'Borrador' : 'Por cobrar'}
                </span>
                <Link className="btn-s ghost" href={`/factura/${invoice.code}`}>
                  Ver factura
                </Link>
                <Link className="btn-s ghost" href="/panel/facturas">
                  Ir a Facturas
                </Link>
              </div>
            ) : (
              <form action={invoiceFromJob} className="row gap-8" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                <input type="hidden" name="id" value={job.id} />
                <button className="btn-s" type="submit" disabled={!items.length}>
                  Crear factura con esta cotización
                </button>
                <small className="sub">La factura queda en Facturas para enviarla por WhatsApp o email.</small>
              </form>
            )}
          </div>
        </div>
      </Sec>

      <Sec title="Notas y fotos">
        <div className={styles.card} id="notas">
          <form action={addJobNote} className="form" style={{ display: 'grid', gap: 8 }}>
            <input type="hidden" name="id" value={job.id} />
            <div className="field">
              <label htmlFor="note-body">Nota</label>
              <textarea id="note-body" name="body" rows={2} maxLength={2000} placeholder="Qué se encontró, qué se hizo, materiales usados…" />
            </div>
            <div className="field">
              <label htmlFor="note-photo">Foto (antes, después, piezas)</label>
              <input id="note-photo" name="photo" type="file" accept="image/*" capture="environment" />
            </div>
            <button className="btn-s" type="submit">
              Guardar nota
            </button>
          </form>
          <div className={styles.timeline}>
            {notes.length === 0 && <div className={styles.empty}>Todavía no hay notas.</div>}
            {notes.map((n) => (
              <div key={n.id} className={`${styles.note} ${n.kind === 'note' || n.kind === 'photo' ? '' : styles.system}`}>
                <small>
                  {fdate(n.created_at, { day: 'numeric', month: 'short' })} · {prTime(n.created_at)} · {n.author_email || 'Pichea'}
                </small>
                {n.body && <p>{n.body}</p>}
                {n.photo_url && (
                  <a href={n.photo_url} target="_blank" rel="noopener">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={n.photo_url} alt="Foto del trabajo" loading="lazy" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      </Sec>

      <Sec title="Datos del trabajo" last>
        <form action={updateJob} className="form panel" id="datos">
          <input type="hidden" name="id" value={job.id} />
          <JobFields job={job} crew={crew} idPrefix="edit" />
          <button className="cta" type="submit">
            Guardar cambios
          </button>
        </form>
      </Sec>
    </PanelShell>
  );
}
