import Agenda from '@/components/Agenda';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { ActBtn, Bars, Chip, DashHero, DTabs, Empty, Kpis, Notice, PANEL_TABS, Sec, Stars } from '@/components/Dash';
import { db, fdate, ftime, getSettings, money, requireSession } from '@/lib/auth';
import { deleteMyListing, setBookingStatus } from '@/app/actions';
import { couponAction, createCoupon, replyReview, reportReview } from '@/app/actions/more';
import { fmtSlot } from '@/lib/booking';
import { icalToken } from '@/lib/ical';
import { siteUrl } from '@/lib/stripe';
import { manageableIds } from '@/lib/team';

export const metadata = { title: 'Panel de negocio — Pichea' };
export const dynamic = 'force-dynamic';

type L = { id: string; name: string; type: string; status: string; verified: boolean; photo_url: string | null; bg: string; plan: string; plan_until: string | null; views: number; clicks: number; bookable: boolean };
type B = { id: string; date: string; guests: number; note: string | null; status: string; user_email: string | null; listing_id: string; created_at: string; time: string | null; nights: number | null; end_date: string | null; amount: number | null; code: string | null; coupon: string | null; paid: boolean; checked_in: boolean };
type Cp = { id: string; listing_id: string; code: string; percent: number; uses: number; max_uses: number | null; expires: string | null; active: boolean };
type R = { id: string; listing_id: string; user_name: string | null; rating: number; body: string; reply: string | null; status: string; created_at: string };
type E = { id: string; title: string; starts_at: string; status: string; price: number; capacity: number | null };
type Conv = { id: string; subject: string; last_at: string };

export default async function Panel({ searchParams }: { searchParams: Promise<{ tab?: string; nuevo?: string; ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab || 'resumen';
  const se = await requireSession('/panel');
  const c = db();
  let listings: L[] = [];
  let bookings: B[] = [];
  let reviews: R[] = [];
  let events: E[] = [];
  let convs: Conv[] = [];
  let coupons: Cp[] = [];
  let ticketRevenue = 0;
  const sold: Record<string, number> = {};
  if (c) {
    const { data } = await c
      .from('listings')
      .select('id,name,type,status,verified,photo_url,bg,plan,plan_until,views,clicks,bookable')
      .in('id', (await manageableIds(se)).concat('__none__'))
      .order('created_at', { ascending: false });
    listings = (data as L[]) || [];
    const ids = listings.map((l) => l.id);
    const [b, r, e, cv, cp] = await Promise.all([
      ids.length ? c.from('bookings').select('id,date,guests,note,status,user_email,listing_id,created_at,time,nights,end_date,amount,code,coupon,paid,checked_in').in('listing_id', ids).order('date', { ascending: true }).order('id').range(0,199) : Promise.resolve({ data: [] }),
      ids.length ? c.from('reviews').select('id,listing_id,user_name,rating,body,reply,status,created_at').in('listing_id', ids).order('created_at', { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
      c.from('events').select('id,title,starts_at,status,price,capacity').eq('owner_id', se.user.id).order('starts_at', { ascending: false }).limit(50),
      c.from('conversations').select('id,subject,last_at').eq('owner_id', se.user.id).eq('kind', 'listing').order('last_at', { ascending: false }).limit(50),
      c.from('coupons').select('id,listing_id,code,percent,uses,max_uses,expires,active').eq('owner_id', se.user.id).order('created_at', { ascending: false }),
    ]);
    coupons = (cp.data as Cp[]) || [];
    bookings = (b.data as B[]) || [];
    if (tab === 'reservas' && bookings.length === 200) {
      for (let offset=200; ;offset+=200) {
        const page = await c.from('bookings').select('id,date,guests,note,status,user_email,listing_id,created_at,time,nights,end_date,amount,code,coupon,paid,checked_in')
          .in('listing_id',ids).order('date').order('id').range(offset,offset+199);
        if (page.error) throw new Error('No se pudo cargar la agenda completa');
        bookings.push(...((page.data || []) as B[]));
        if ((page.data || []).length < 200) break;
      }
    }
    reviews = (r.data as R[]) || [];
    events = (e.data as E[]) || [];
    convs = (cv.data as Conv[]) || [];
    if (events.length) {
      const { data: t } = await c.from('tickets').select('event_id,qty,status').in('event_id', events.map((x) => x.id)).neq('status', 'cancelled');
      for (const x of (t as { event_id: string; qty: number; status: string; amount?: number }[]) || []) sold[x.event_id] = (sold[x.event_id] || 0) + x.qty;
      const { data: paidT } = await c.from('tickets').select('amount').in('event_id', events.map((x) => x.id)).in('status', ['paid', 'used']);
      ticketRevenue = ((paidT as { amount: number }[]) || []).reduce((n, x) => n + Number(x.amount || 0), 0);
    }
  }
  const st = await getSettings();
  const nameOf = (id: string) => listings.find((l) => l.id === id)?.name || id;
  const ordered = bookings.slice().sort((a,b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
  const pending = bookings.filter((b) => b.status === 'pending');
  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  const avg = reviews.length ? reviews.reduce((a, b) => a + b.rating, 0) / reviews.length : 0;
  const views = listings.reduce((n, l) => n + (l.views || 0), 0);
  const clicks = listings.reduce((n, l) => n + (l.clicks || 0), 0);
  const noReply = reviews.filter((r) => !r.reply).length;

  // reservas por día (próximos 7)
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() + i * 864e5);
    const iso = d.toISOString().slice(0, 10);
    return { label: d.toLocaleDateString('es-PR', { weekday: 'narrow' }), value: bookings.filter((b) => b.date === iso && b.status !== 'cancelled').length };
  });

  return (
    <>
      <DashHero
        title="Mi negocio"
        subtitle={listings.length ? `${listings.length} negocio(s) en Pichea` : 'Publica o reclama tu negocio'}
        s={se}
        active="/panel"
        action={
          <Link href="/publicar" className="icon-btn" aria-label="Añadir negocio" style={{ background: '#F52235' }}>
            <Icon name="plus" size={20} stroke={2.4} />
          </Link>
        }
      />
      <DTabs
        base="/panel"
        tab={tab}
        tabs={PANEL_TABS.map((t) => ({ ...t, badge: t.key === 'reservas' ? pending.length : t.key === 'resenas' ? noReply : undefined }))}
      />
      {sp.nuevo && <Notice>{tab === 'eventos' ? '¡Evento enviado! Lo revisamos y lo publicamos pronto.' : '¡Recibido! Tu negocio está en revisión. Lo verificamos y lo publicamos pronto.'}</Notice>}
      {sp.error === 'ocupado' && <Notice kind="err">No se pudo confirmar la reserva. Revisa si la fecha está ocupada.</Notice>}
      {sp.ok && <Notice>Cambios guardados.</Notice>}

      {tab === 'resumen' && (
        <>
          {listings.length === 0 ? (
            <Sec last>
              <Empty cta={{ href: '/publicar', label: 'Publicar mi negocio' }}>
                Todavía no tienes un negocio. Publícalo gratis o busca el tuyo y tócale “Reclamar este negocio”.
              </Empty>
            </Sec>
          ) : (
            <Sec title="Pendiente contigo">
              <div className="panel dash-tasks">
                <Link href="/panel?tab=reservas" className="menu-row">
                  <span><b>{pending.length} reserva(s) por confirmar</b><small>Revisa la fecha y responde a tus clientes.</small></span><Icon name="chevron" size={18} />
                </Link>
                <Link href="/panel?tab=resenas" className="menu-row">
                  <span><b>{noReply} reseña(s) sin responder</b><small>Una respuesta ayuda a crear confianza.</small></span><Icon name="chevron" size={18} />
                </Link>
                <Link href="/panel?tab=negocios" className="menu-row">
                  <span><b>Completa la información de tu negocio</b><small>Agrega fotos, horario y detalles para mejorar tu perfil.</small></span><Icon name="chevron" size={18} />
                </Link>
                <Link href="/planes" className="menu-row">
                  <span><b>Haz que más personas te encuentren</b><small>Desde {money(st.plan_pro_price)}/mes.</small></span><Icon name="chevron" size={18} />
                </Link>
              </div>
              <div className="dash-shortcuts">
                <Link href="/publicar" className="btn-s red">+ Añadir negocio</Link>
                {listings[0]?.id && <Link href={`/negocio/${encodeURIComponent(listings[0].id)}`} className="btn-s ghost">Ver mi página</Link>}
              </div>
            </Sec>
          )}
          <Sec><Link href="/panel/estadisticas" className="addbar"><span><b>Estadísticas del negocio</b><small>Ventas, reservas, pedidos y rendimiento del catálogo.</small></span><span className="addbtn">Abrir</span></Link></Sec>
          <Sec title="El rendimiento de tu negocio">
            <Kpis
              items={[
                { label: 'Visitas al perfil', value: views },
                { label: 'Clics de contacto', value: clicks },
                { label: 'Reservas nuevas', value: pending.length, color: pending.length ? '#F52235' : undefined },
                { label: 'Confirmadas', value: confirmed.length, color: '#1E6B3E' },
                { label: 'Calificación', value: avg ? avg.toFixed(1) + ' ★' : '—', hint: `${reviews.length} reseñas` },
                { label: 'Conversaciones', value: convs.length },
              ]}
            />
          </Sec>
          <Sec title="Reservas próximos 7 días" last>
            <Bars data={week} />
          </Sec>
        </>
      )}

      {tab === 'reservas' && (
        <>
          <Sec>
            <div className="row gap-8">
              <Link href="/panel/checkin" className="cta navy" style={{ height: 44, fontSize: 14 }}>
                Escanear / check-in
              </Link>
            </div>
            {listings.filter((l) => l.bookable).map((l) => (
              <div key={l.id} className="info" style={{ fontSize: 12, wordBreak: 'break-all' }}>
                <b>Sincroniza {l.name} con Airbnb, Booking o Google Calendar (iCal):</b>
                <br />
                {`${siteUrl()}/api/ical/${l.id}?k=${icalToken(l.id)}`}
              </div>
            ))}
          </Sec>
          <Sec title="Reservas" last>
            {bookings.length === 0 ? (
              <Empty>Cuando un cliente reserve, aparecerá aquí para que la confirmes. Activa “Acepta reservas” en tu negocio.</Empty>
            ) : (
              <Agenda today={new Date(Date.now() - 4 * 3600e3).toISOString().slice(0,10)} entries={ordered.map(b => ({date:b.date, end:b.end_date, status:b.status, business:nameOf(b.listing_id)}))}>
                {ordered.map((b) => (
                    <div key={b.id} className="drow">
                      <div className="top">
                        <span className="t">
                          {fdate(b.date, { weekday: 'short', day: 'numeric', month: 'short' })}
                          {b.time ? ` · ${fmtSlot(b.time)}` : ''}
                          {b.nights ? ` → ${fdate(b.end_date, { day: 'numeric', month: 'short' })} (${b.nights}n)` : ''}
                        </span>
                        <Chip status={b.status} />
                      </div>
                      <span className="m">
                        {nameOf(b.listing_id)} · {b.guests} persona(s){b.user_email ? ` · ${b.user_email}` : ''}
                      </span>
                      <span className="m" style={{ fontWeight: 700 }}>
                        {b.amount ? money(b.amount) : ''}
                        {b.coupon ? ` · cupón ${b.coupon}` : ''}
                        {b.code ? ` · código ${b.code}` : ''}
                        {b.paid ? ' · Pagada' : ''}
                        {b.checked_in ? ' · ✅ llegó' : ''}
                      </span>
                      {b.note && <div className="info">{b.note}</div>}
                      {b.status === 'pending' && (
                        <div className="acts">
                          <ActBtn action={setBookingStatus} fields={{ id: b.id, status: 'confirmed' }} label="Confirmar" kind="green" />
                          <ActBtn action={setBookingStatus} fields={{ id: b.id, status: 'cancelled' }} label="Rechazar" kind="ghost" />
                        </div>
                      )}
                      {b.status === 'confirmed' && (
                        <div className="acts">
                          <ActBtn action={setBookingStatus} fields={{ id: b.id, status: 'cancelled' }} label="Cancelar" kind="ghost" />
                        </div>
                      )}
                    </div>
                  ))}
              </Agenda>
            )}
          </Sec>
        </>
      )}

      {tab === 'negocios' && (
        <Sec title="Mis negocios" right={<Link href="/publicar">+ Añadir</Link>} last>
          {listings.length === 0 ? (
            <Empty cta={{ href: '/publicar', label: 'Publicar mi negocio' }}>Todavía no has publicado un negocio.</Empty>
          ) : (
            <div className="list">
              {listings.map((l) => (
                <div key={l.id} className="drow">
                  <div className="top">
                    <div className="row gap-12" style={{ minWidth: 0 }}>
                      <div className="thumb" style={{ width: 56, height: 56, borderRadius: 12, flexShrink: 0, background: l.photo_url ? `center/cover url(${l.photo_url})` : l.bg }} />
                      <div style={{ minWidth: 0 }}>
                        <div className="t">{l.name}</div>
                        <div className="m">
                          {l.type} · {l.views} visitas · {l.clicks} clics
                        </div>
                      </div>
                    </div>
                    <Chip status={l.status} label={l.status === 'approved' ? (l.plan !== 'free' ? `⭐ ${l.plan}` : 'Publicado') : undefined} />
                  </div>
                  <div className="acts">
                    <Link href={`/panel/editar/${l.id}`} className="btn-s">
                      Editar
                    </Link>
                    {l.status === 'approved' && (
                      <Link href={`/negocio/${l.id}`} className="btn-s ghost">
                        Ver
                      </Link>
                    )}
                    <Link href={`/planes?negocio=${l.id}`} className="btn-s red">
                      Destacar
                    </Link>
                    <ActBtn action={deleteMyListing} fields={{ id: l.id }} label="Borrar" kind="ghost" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Sec>
      )}

      {tab === 'resenas' && (
        <Sec title="Reseñas" right={avg ? <span className="row gap-8"><Stars n={avg} /> {avg.toFixed(1)}</span> : undefined} last>
          {reviews.length === 0 ? (
            <Empty>Pide a tus clientes que te dejen una reseña en tu perfil de Pichea.</Empty>
          ) : (
            <div className="list">
              {reviews.map((r) => (
                <div key={r.id} className="drow">
                  <div className="top">
                    <span className="t">{r.user_name || 'Cliente'}</span>
                    <Stars n={r.rating} size={13} />
                  </div>
                  <span className="m">
                    {nameOf(r.listing_id)} · {fdate(r.created_at)}
                  </span>
                  {r.body && <div className="info">{r.body}</div>}
                  <form action={replyReview} className="inline-form">
                    <input type="hidden" name="id" value={r.id} />
                    <input name="reply" defaultValue={r.reply || ''} placeholder="Responder públicamente…" maxLength={800} aria-label="Respuesta" />
                    <button className="btn-s" type="submit">
                      {r.reply ? 'Editar' : 'Responder'}
                    </button>
                  </form>
                  {r.status === 'approved' && (
                    <div className="acts">
                      <ActBtn action={reportReview} fields={{ id: r.id }} label="Reportar" kind="ghost" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Sec>
      )}

      {tab === 'mensajes' && (
        <Sec title="Mensajes de clientes" right={<Link href="/mensajes">Todos</Link>} last>
          {convs.length === 0 ? (
            <Empty>Cuando un cliente te escriba desde tu perfil, aparecerá aquí.</Empty>
          ) : (
            <div className="list">
              {convs.map((cv) => (
                <Link key={cv.id} href={`/mensajes/${cv.id}`} className="drow">
                  <div className="top">
                    <span className="t">{cv.subject}</span>
                    <span className="m">{ftime(cv.last_at)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Sec>
      )}

      {tab === 'eventos' && (
        <Sec title="Mis eventos" right={<Link href="/panel/evento">+ Nuevo</Link>} last>
          <div className="row gap-8">
            <Link href="/panel/evento" className="cta" style={{ height: 46, fontSize: 14 }}>
              Crear evento
            </Link>
            <Link href="/panel/checkin" className="cta navy" style={{ height: 46, fontSize: 14 }}>
              Check-in de boletos
            </Link>
          </div>
          {events.length === 0 ? (
            <Empty>Publica fiestas, conciertos o actividades y vende boletos con QR.</Empty>
          ) : (
            <div className="list">
              {events.map((e) => (
                <div key={e.id} className="drow">
                  <div className="top">
                    <Link href={`/eventos/${e.id}`} className="t">{e.title}</Link>
                    <Chip status={e.status} />
                  </div>
                  <span className="m" style={{ textTransform: 'capitalize' }}>
                    {ftime(e.starts_at)} · {Number(e.price) > 0 ? money(e.price) : 'Gratis'} · {sold[e.id] || 0}
                    {e.capacity ? `/${e.capacity}` : ''} boletos
                  </span>
                </div>
              ))}
            </div>
          )}
        </Sec>
      )}

      {tab === 'cupones' && (
        <Sec title="Cupones de descuento" last>
          {listings.length === 0 ? (
            <Empty cta={{ href: '/publicar', label: 'Publicar mi negocio' }}>Publica tu negocio para crear cupones.</Empty>
          ) : (
            <form action={createCoupon} className="form panel">
              <div className="row gap-8">
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="code">Código</label>
                  <input id="code" name="code" required maxLength={20} placeholder="VERANO20" style={{ textTransform: 'uppercase' }} />
                </div>
                <div className="field" style={{ width: 90 }}>
                  <label htmlFor="percent">% desc.</label>
                  <input id="percent" name="percent" type="number" min={1} max={90} defaultValue={10} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="listing_id">Negocio</label>
                <select id="listing_id" name="listing_id">
                  {listings.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="row gap-8">
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="max_uses">Usos máximos</label>
                  <input id="max_uses" name="max_uses" type="number" min={1} placeholder="Sin límite" />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="expires">Expira</label>
                  <input id="expires" name="expires" type="date" />
                </div>
              </div>
              <button className="cta" type="submit" style={{ height: 48, fontSize: 15 }}>
                Crear cupón
              </button>
            </form>
          )}
          <div className="list">
            {coupons.map((cp) => (
              <div key={cp.id} className="drow">
                <div className="top">
                  <span className="t" style={{ letterSpacing: 1 }}>{cp.code}</span>
                  <Chip status={cp.active ? 'approved' : 'cancelled'} label={cp.active ? `${cp.percent}% activo` : 'Pausado'} />
                </div>
                <span className="m">
                  {nameOf(cp.listing_id)} · {cp.uses}
                  {cp.max_uses ? `/${cp.max_uses}` : ''} usos{cp.expires ? ` · expira ${fdate(cp.expires)}` : ''}
                </span>
                <div className="acts">
                  <ActBtn action={couponAction} fields={{ id: cp.id, action: 'toggle' }} label={cp.active ? 'Pausar' : 'Activar'} kind="ghost" />
                  <ActBtn action={couponAction} fields={{ id: cp.id, action: 'delete' }} label="Borrar" kind="ghost" />
                </div>
              </div>
            ))}
          </div>
        </Sec>
      )}

      {tab === 'billetera' && (() => {
        const pct = Number(st.commission_pct) || 0;
        const bookingGross = confirmed.reduce((n, b) => n + Number(b.amount || 0), 0);
        const gross = bookingGross + ticketRevenue;
        const fee = Math.round(gross * pct) / 100;
        const months = Array.from({ length: 6 }, (_, i) => {
          const d = new Date();
          d.setMonth(d.getMonth() - (5 - i));
          const key = d.toISOString().slice(0, 7);
          return { label: d.toLocaleDateString('es-PR', { month: 'short' }), value: confirmed.filter((b) => b.date.startsWith(key)).reduce((n, b) => n + Number(b.amount || 0), 0) };
        });
        return (
          <>
            <Sec>
              <Kpis
                items={[
                  { label: 'Ventas brutas', value: money(gross) },
                  { label: `Comisión Pichea (${pct}%)`, value: money(fee) },
                  { label: 'Tu ganancia neta', value: money(gross - fee), color: '#1E6B3E' },
                  { label: 'Reservas confirmadas', value: confirmed.length },
                  { label: 'Ventas de reservas', value: money(bookingGross) },
                  { label: 'Ventas de boletos', value: money(ticketRevenue) },
                ]}
              />
            </Sec>
            <Sec title="Ventas por mes (reservas)">
              <Bars data={months} />
            </Sec>
            <Sec last>
              <div className="info">
                Hoy cobras directo al cliente (efectivo, ATH Móvil o tarjeta) y la comisión se liquida con Pichea. Cuando se active el pago en línea con división automática (Stripe Connect), el dinero llegará solo a tu cuenta.
              </div>
            </Sec>
          </>
        );
      })()}

      {tab === 'plan' && (
        <Sec title="Tu plan" last>
          {listings.length === 0 && <Empty cta={{ href: '/publicar', label: 'Publicar mi negocio' }}>Publica tu negocio para escoger un plan.</Empty>}
          {listings.map((l) => (
            <div key={l.id} className="drow">
              <div className="top">
                <span className="t">{l.name}</span>
                <Chip status={l.plan === 'free' ? 'pending' : 'approved'} label={l.plan === 'free' ? 'Gratis' : l.plan.toUpperCase()} />
              </div>
              <span className="m">{l.plan !== 'free' && l.plan_until ? `Activo hasta ${fdate(l.plan_until, { day: 'numeric', month: 'long' })}` : 'Sube a Pro para salir destacado y primero en búsquedas.'}</span>
              <div className="acts">
                <Link href={`/planes?negocio=${l.id}`} className="btn-s red">
                  {l.plan === 'free' ? 'Ver planes' : 'Renovar'}
                </Link>
              </div>
            </div>
          ))}
        </Sec>
      )}
    </>
  );
}