import { NextStep } from '@/components/NextStep';
import { businessTrialAccess } from '@/lib/business-trial';
import DashboardBusinessCard, { DashboardBusinessGrid } from '@/components/DashboardBusinessCard';
import PanelShortcuts from '@/components/PanelShortcuts';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { filterTabsByAreas } from '@/lib/business-areas';
import { sectionsFor } from '@/lib/fsm-data';
import type { ReactNode } from 'react';
import ZohoFrame from '@/components/panel/ZohoFrame';
import { ActBtn, Bars, Chip, DashHero, DTabs, Empty, Kpis, MonthCal, Notice, PANEL_TABS, Sec, Stars } from '@/components/Dash';
import { db, fdate, ftime, getSettings, money, requireSession } from '@/lib/auth';
import { setBookingStatus } from '@/app/actions';
import { couponAction, createCoupon, replyReview, reportReview } from '@/app/actions/more';
import { fmtSlot } from '@/lib/booking';
import { icalToken } from '@/lib/ical';
import { siteUrl } from '@/lib/stripe';
import { manageableIds } from '@/lib/team';
import { BusinessHint, BusinessMetrics, RegionLinks } from './BusinessOverview';
import mobileLight from './business-overview.module.css';
import { completeness, type CompletableListing } from '@/lib/completeness';
import { listingStats, pctChange } from '@/lib/stats';
import { couponPublic } from '@/app/actions/offers';
import PushToggle from '@/components/PushToggle';
import { planRenewal, requestPlanPerk } from '@/app/actions/more';
import { activePlan, PLAN_PERKS } from '@/lib/plans';
import { findListingSubscription, hasStripe } from '@/lib/stripe';
import { WHATSAPP_NUMBER } from '@/lib/config';

export const metadata = { title: 'Panel de negocio — Pichea' };
export const dynamic = 'force-dynamic';

type L = CompletableListing & { town?: string | null; address?: string | null; id: string; owner_id: string | null; name: string; type: string; status: string; verified: boolean; photo_url: string | null; bg: string; plan: string; plan_until: string | null; views: number; clicks: number; bookable: boolean };
type B = { id: string; date: string; guests: number; note: string | null; status: string; user_email: string | null; listing_id: string; created_at: string; time: string | null; nights: number | null; end_date: string | null; amount: number | null; code: string | null; coupon: string | null; checked_in: boolean; paid: boolean };
type Cp = { id: string; listing_id: string; code: string; percent: number; uses: number; max_uses: number | null; expires: string | null; active: boolean; public?: boolean; title?: string | null };
type R = { id: string; listing_id: string; user_name: string | null; rating: number; body: string; reply: string | null; status: string; created_at: string };
type E = { id: string; title: string; starts_at: string; status: string; price: number; capacity: number | null; series_id?: string | null };
type Conv = { id: string; subject: string; last_at: string };

import { commentSpamMessage } from '@/lib/public-comment-spam';

export default async function Panel({ searchParams }: { searchParams: Promise<{ tab?: string; nuevo?: string; ok?: string; ya?: string; renueva?: string; cancelado?: string; pedido?: string; error?: string; visibilidad?: string }> }) {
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
      .select('id,owner_id,name,town,address,type,status,verified,photo_url,bg,plan,plan_until,views,clicks,bookable,gallery,about,hours,week_hours,phone,whatsapp,website,instagram,facebook,tiktok,video_url,videos,services,lat,lng,google_url')
      .in('id', (await manageableIds(se)).concat('__none__'))
      .order('created_at', { ascending: false });
    // Un plan vencido cuenta como Gratis en todo el panel.
    listings = ((data as L[]) || []).map((l) => ({ ...l, plan: activePlan(l.plan, l.plan_until) }));
    const ids = listings.map((l) => l.id);
    const [b, r, e, cv, cp] = await Promise.all([
      ids.length ? c.from('bookings').select('id,date,guests,note,status,user_email,listing_id,created_at,time,nights,end_date,amount,code,coupon,checked_in,paid').in('listing_id', ids).order('date', { ascending: true }).limit(200) : Promise.resolve({ data: [] }),
      ids.length ? c.from('reviews').select('id,listing_id,user_name,rating,body,reply,status,created_at').in('listing_id', ids).order('created_at', { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
      c.from('events').select('id,title,starts_at,status,price,capacity,series_id').eq('owner_id', se.user.id).order('starts_at', { ascending: false }).limit(50),
      c.from('conversations').select('id,subject,last_at').eq('owner_id', se.user.id).eq('kind', 'listing').order('last_at', { ascending: false }).limit(50),
      c.from('coupons').select('id,listing_id,code,percent,uses,max_uses,expires,active,public,title').eq('owner_id', se.user.id).order('created_at', { ascending: false }).then(async (r) => (r.error ? await c.from('coupons').select('id,listing_id,code,percent,uses,max_uses,expires,active').eq('owner_id', se.user.id).order('created_at', { ascending: false }) : r)),
    ]);
    coupons = (cp.data as Cp[]) || [];
    bookings = (b.data as B[]) || [];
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
  const ids7 = listings.map((l) => l.id);
  const [s7, prodCounts, sales30] = await Promise.all([
    tab === 'resumen' ? listingStats(ids7, 7) : Promise.resolve(null),
    (async () => {
      const m: Record<string, number> = {};
      if (!c || !ids7.length || tab !== 'resumen') return m;
      const { data } = await c.from('products').select('listing_id').in('listing_id', ids7).eq('active', true);
      for (const p of (data as { listing_id: string }[]) || []) m[p.listing_id] = (m[p.listing_id] || 0) + 1;
      return m;
    })(),
    (async () => {
      if (!c || !ids7.length || tab !== 'resumen') return 0;
      const since30 = new Date(Date.now() - 30 * 864e5).toISOString();
      const [o, inv] = await Promise.all([
        c.from('orders').select('total').in('listing_id', ids7).eq('paid', true).gte('created_at', since30),
        c.from('invoices').select('total').in('listing_id', ids7).eq('status', 'paid').gte('created_at', since30),
      ]);
      const b = bookings.filter((x) => x.paid && x.status !== 'cancelled' && x.created_at >= since30).reduce((n, x) => n + Number(x.amount || 0), 0);
      return b + ((o.data as { total: number }[]) || []).reduce((n, x) => n + Number(x.total || 0), 0) + ((inv.data as { total: number }[]) || []).reduce((n, x) => n + Number(x.total || 0), 0);
    })(),
  ]);
  const nameOf = (id: string) => listings.find((l) => l.id === id)?.name || id;
  const pending = bookings.filter((b) => b.status === 'pending');
  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  const avg = reviews.length ? reviews.reduce((a, b) => a + b.rating, 0) / reviews.length : 0;
  const views = listings.reduce((n, l) => n + (l.views || 0), 0);
  const clicks = listings.reduce((n, l) => n + (l.clicks || 0), 0);
  const noReply = reviews.filter((r) => !r.reply).length;


  const planRows = tab === 'plan'
    ? await Promise.all(listings.map(async (l) => ({ l, sub: l.plan !== 'free' && hasStripe() ? await findListingSubscription(l.id) : null })))
    : [];

  const showBusinessTrial = tab === 'resumen' && listings.length > 0 && await businessTrialAccess(se);
  const dashboardTabs = filterTabsByAreas(PANEL_TABS, await sectionsFor(se)).map((t) => ({ ...t, badge: t.key === 'reservas' ? pending.length : t.key === 'resenas' ? noReply : undefined }));

  const subtitles: Record<string, string> = { reservas: 'Confirma, mueve y sigue las reservas de tus negocios', negocios: 'Tus fichas en Pichea y su estado', resenas: 'Lo que dicen tus clientes y tus respuestas', mensajes: 'Conversaciones con clientes interesados', eventos: 'Tus eventos y su publicación', cupones: 'Cupones con QR para tus clientes', billetera: 'Tu saldo, pagos y retiros', plan: 'Tu plan y lo que incluye' };
  const Frame = ({ children }: { children: ReactNode }) => tab === 'resumen' ? <>{children}</> : <ZohoFrame base="/panel" tab={tab} tabs={dashboardTabs} subtitle={subtitles[tab]}>{children}</ZohoFrame>;
  const vista = (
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
        tabs={dashboardTabs}
        desktopOnly
      />
      <Frame>
      {sp.nuevo && <Notice>{tab === 'eventos' ? '¡Evento enviado! Lo revisamos y lo publicamos pronto.' : '¡Recibido! Tu negocio está en revisión. Lo verificamos y lo publicamos pronto.'}</Notice>}
      {sp.ok && <Notice>Cambios guardados.</Notice>}
      {tab === 'negocios' && sp.visibilidad === 'retirada' && <Notice>Ficha retirada del directorio. Para publicarla de nuevo necesita aprobación de Administración.</Notice>}
      {tab === 'negocios' && sp.visibilidad === 'error' && <Notice kind="err">No pudimos retirar la ficha. Confirma que esté publicada y que tengas permiso para retirarla.</Notice>}
      {tab === 'resenas' && (commentSpamMessage(sp.error) || sp.error === 'resena') &&
        <Notice kind="err">{commentSpamMessage(sp.error) || 'No pudimos guardar tu respuesta. Intenta de nuevo.'}</Notice>}

      {tab === 'resumen' && (
        <>
          {showBusinessTrial && <Sec>
            <BusinessHint kind="store" title="Prueba gratis las herramientas nuevas" href="/panel/prueba-negocios">Plano de mesas, marca blanca, anuncios e impuestos sin tarjeta ni renovación automática.</BusinessHint>
          </Sec>}
          <PushToggle />
          <Sec>
            <BusinessHint kind="store" title="Booking Pro" href="/panel/agenda">Gestiona citas, personal, servicios, membresías y cobros por negocio.</BusinessHint>
          </Sec>
          <Sec>
            <BusinessMetrics
              items={[
                {
                  label: s7?.ready ? 'Visitas (7 días)' : 'Visitas acumuladas', icon: 'search', tone: 'blue',
                  value: (s7?.ready ? s7.totalViews : views).toLocaleString('es-PR'),
                  hint: s7?.ready ? pctChange(s7.totalViews, s7.prevViews) : 'Total de siempre',
                  good: s7 ? s7.totalViews >= s7.prevViews : undefined,
                },
                {
                  label: s7?.ready ? 'Contactos (7 días)' : 'Clics acumulados', icon: 'chat', tone: 'violet',
                  value: (s7?.ready ? s7.totalContacts : clicks).toLocaleString('es-PR'),
                  hint: s7?.ready ? pctChange(s7.totalContacts, s7.prevContacts) : 'Llamadas, WhatsApp y más',
                  good: s7 ? s7.totalContacts >= s7.prevContacts : undefined,
                },
                { label: 'Ventas cobradas (30 días)', icon: 'bag', tone: 'teal', value: money(sales30), hint: pending.length ? `${pending.length} reserva(s) por confirmar` : `${confirmed.length} reserva(s) confirmadas` },
                { label: 'Reseñas', icon: 'star', tone: 'orange', value: avg ? `${avg.toFixed(1)} ★` : '—', hint: noReply ? `${noReply} sin responder` : `${reviews.length} reseñas` },
              ]}
            />
            <Link href="/panel/estadisticas" className="btn-s ghost" style={{ alignSelf: 'flex-start' }}>
              Ver todas las estadísticas
            </Link>
          </Sec>
          {listings.length>0 && <NextStep title={pending.length?'Reservas por confirmar · '+pending.length:noReply?'Reseñas por responder · '+noReply:'Gestiona tu negocio'}
 hint={pending.length?'Revisa la fecha y la disponibilidad antes de confirmar.':noReply?'Contesta las reseñas pendientes desde tu panel.':'Abre tus herramientas diarias o revisa qué falta en cada perfil.'}
 actions={[
   ...(pending.length ? [['Confirmar reservas','/panel?tab=reservas'] as [string,string]]:[]),
   ...(noReply ? [['Responder reseñas','/panel?tab=resenas'] as [string,string]]:[]),
   ['Agenda','/panel/agenda'],
   ...dashboardTabs.filter(x=>['facturas','connect'].includes(x.key)&&x.href).map(x=>[x.key==='connect'?'Digital Card':x.label,x.href!] as [string,string]),
   ['Completar perfiles','#completar-perfiles']
 ]}/>}
          <PanelShortcuts base="/panel" tab={tab} tabs={dashboardTabs} />
          {listings.length > 0 && <>
            <BusinessHint kind="map" title="Mira cómo van tus fichas por zona" href="/panel/estadisticas">Toca una región para ver sus visitas y contactos.</BusinessHint>
            <Sec><RegionLinks listings={listings} /></Sec>
          </>}
          {listings.length === 0 ? (
            <Sec last>
              <Empty cta={{ href: '/publicar', label: 'Publicar mi negocio' }}>
                Todavía no tienes un negocio. Publícalo gratis o busca el tuyo y tócale “Reclamar este negocio”.
              </Empty>
            </Sec>
          ) : (
            <>
              <Sec title="Qué hacer hoy">
                <div className="panel" style={{ padding: '4px 18px' }}>
                  {pending.length > 0 && (
                    <Link href="/panel?tab=reservas" className="menu-row">
                      Confirma {pending.length} reserva(s) <Icon name="chevron" size={18} />
                    </Link>
                  )}
                  {noReply > 0 && (
                    <Link href="/panel?tab=resenas" className="menu-row">
                      Responde {noReply} reseña(s) <Icon name="chevron" size={18} />
                    </Link>
                  )}
                  {convs.length > 0 && (
                    <Link href="/panel?tab=mensajes" className="menu-row">
                      Revisa tus mensajes ({convs.length}) <Icon name="chevron" size={18} />
                    </Link>
                  )}
                  <Link href="/panel/ai" className="menu-row">
                    ✨ Mejora tu página y tus fotos con Pichea AI <Icon name="chevron" size={18} />
                  </Link>
                  {listings.some((l) => l.plan === 'free') && (
                    <Link href="/planes" className="menu-row">
                      Destaca tu negocio desde {money(st.plan_pro_price)}/mes <Icon name="chevron" size={18} />
                    </Link>
                  )}
                </div>
              </Sec>
              <BusinessHint kind="store" title="Pon tu ficha al día" href="/panel/pagina">Empieza por los horarios, el contacto y una foto clara.</BusinessHint>
              <div id="completar-perfiles" style={{scrollMarginTop:100}}/><Sec title="Tu perfil" last>
                <div className="list">
                  {listings.map((l) => {
                    const cp = completeness(l, { products: prodCounts[l.id] || 0 });
                    const missing = cp.steps.filter((x) => !x.done);
                    return (
                      <div key={l.id} className="drow">
                        <div className="top">
                          <span className="t">{l.name}</span>
                          <b style={{ color: cp.pct === 100 ? '#1E6B3E' : 'var(--text)' }}>{cp.pct}%</b>
                        </div>
                        <div className="st-progress" role="progressbar" aria-valuenow={cp.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Perfil de ${l.name} completo al ${cp.pct}%`}>
                          <i style={{ width: `${cp.pct}%` }} />
                        </div>
                        {missing.length === 0 ? (
                          <span className="m">Tu perfil está completo. Los perfiles completos reciben más contactos.</span>
                        ) : (
                          <>
                            <span className="m">Te falta:</span>
                            <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
                              {missing.map((x) => (
                                <Link key={x.key} href={x.href} className="btn-s ghost">
                                  + {x.label}
                                </Link>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Sec>
            </>
          )}
        </>
      )}

      {tab === 'reservas' && (
        <>
          <Sec>
            <MonthCal busy={[...new Set(confirmed.map((b) => b.date))]} pending={[...new Set(pending.map((b) => b.date))]} />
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
              <div className="list">
                {bookings
                  .slice()
                  .sort((a, b) => (a.status === 'pending' ? -1 : 0) - (b.status === 'pending' ? -1 : 0) || a.date.localeCompare(b.date))
                  .map((b) => (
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
              </div>
            )}
          </Sec>
        </>
      )}

      {tab === 'negocios' && (
        <Sec title="Mis negocios" right={<Link href="/publicar">+ Añadir</Link>} last>
          {listings.length === 0 ? (
            <Empty cta={{ href: '/publicar', label: 'Publicar mi negocio' }}>Todavía no has publicado un negocio.</Empty>
          ) : (
            <DashboardBusinessGrid>
              {listings.map((l) => (
                <DashboardBusinessCard key={l.id} business={l}
                  statusLabel={l.status === 'approved' ? 'Publicado' : undefined}
                  badges={l.plan !== 'free' ? <span className="admin-tag featured">{l.plan === 'premium' ? 'Premium' : 'Pro'}</span> : undefined}
                  actions={<>
                    <Link href={`/planes?negocio=${encodeURIComponent(l.id)}`} className="btn-s red">Destacar</Link>
                    {l.status === 'approved' && (se.isAdmin || l.owner_id === se.user.id) &&
                      <Link href={`/panel/retirar/${encodeURIComponent(l.id)}`} prefetch={false} className="btn-s ghost">Retirar ficha</Link>}
                  </>}
                />
              ))}
            </DashboardBusinessGrid>
          )}
        </Sec>
      )}

      {tab === 'resenas' && (
        <Sec title="Reseñas" right={avg ? <span className="row gap-8"><Stars n={avg} /> {avg.toFixed(1)}</span> : undefined} last>
          <div className="info">
            <b>Reseñas de Google:</b> Google no deja contestarlas desde otra app sin conectar tu perfil de empresa. Contéstalas desde Google.
            {listings.filter((l) => l.google_url).map((l) => (
              <span key={l.id}>
                {' '}
                <a href={l.google_url!} target="_blank" rel="noopener">
                  Abrir reseñas de {l.name} en Google
                </a>
                .
              </span>
            ))}
          </div>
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
                  <div className="acts">
                    {r.status === 'approved' && <ActBtn action={reportReview} fields={{ id: r.id }} label="Reportar" kind="ghost" />}
                  </div>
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
                  {e.series_id && ['pending', 'approved'].includes(e.status) && new Date(e.starts_at).getTime() > Date.now() && (
                    <div className="acts"><Link href={`/panel/evento/${e.id}`} className="pill-btn">Editar solo esta fecha</Link></div>
                  )}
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
              <div className="field">
                <label htmlFor="title">Título de la oferta (opcional)</label>
                <input id="title" name="title" maxLength={80} placeholder="Ej: 2x1 en cortes los martes" />
              </div>
              <label className="row gap-8" style={{ fontWeight: 700, fontSize: 14 }}>
                <input type="checkbox" name="public" /> Enseñarlo como oferta en mi perfil (los clientes lo guardan con QR y ganan puntos)
              </label>
              <button className="cta" type="submit" style={{ height: 48, fontSize: 15 }}>
                Crear cupón
              </button>
            </form>
          )}
          <div className="list">
            {coupons.map((cp) => (
              <div key={cp.id} className="drow">
                <div className="top">
                  <span className="t" style={{ letterSpacing: 1 }}>
                    {cp.code}
                    {cp.public ? ' · en tu perfil' : ''}
                  </span>
                  <Chip status={cp.active ? 'approved' : 'cancelled'} label={cp.active ? `${cp.percent}% activo` : 'Pausado'} />
                </div>
                <span className="m">
                  {nameOf(cp.listing_id)} · {cp.uses}
                  {cp.max_uses ? `/${cp.max_uses}` : ''} usos{cp.expires ? ` · expira ${fdate(cp.expires)}` : ''}
                </span>
                <div className="acts">
                  <ActBtn action={couponAction} fields={{ id: cp.id, action: 'toggle' }} label={cp.active ? 'Pausar' : 'Activar'} kind="ghost" />
                  {cp.public !== undefined && <ActBtn action={couponPublic} fields={{ id: cp.id, title: cp.title || '' }} label={cp.public ? 'Quitar de mi perfil' : 'Enseñar en mi perfil'} kind="ghost" />}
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
        // Premium: sin comisión de Pichea en las ventas de ese negocio (y en boletos si el dueño tiene Premium).
        const premiumIds = new Set(listings.filter((l) => l.plan === 'premium').map((l) => l.id));
        const feeBase = confirmed.filter((b) => !premiumIds.has(b.listing_id)).reduce((n, b) => n + Number(b.amount || 0), 0) + (premiumIds.size ? 0 : ticketRevenue);
        const fee = Math.round(feeBase * pct) / 100;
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
                  { label: premiumIds.size ? `Comisión Pichea (${pct}%, Premium sin comisión)` : `Comisión Pichea (${pct}%)`, value: money(fee) },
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
          {sp.ya && <Notice>Ese negocio ya tiene un plan con cobro mensual. Lo manejas aquí.</Notice>}
          {sp.cancelado && <Notice>Listo. No se cobra el próximo mes y el plan sigue hasta la fecha que ves abajo.</Notice>}
          {sp.renueva && <Notice>Listo. El plan se renueva solo cada mes.</Notice>}
          {sp.pedido && <Notice>{sp.pedido === 'tv' ? 'Recibimos tu pedido de entrevista en Pichea TV. Te contactamos para coordinar.' : 'Recibimos tu pedido de contenido de Pichea Agency. Te contactamos para coordinar.'}</Notice>}
          {sp.error === 'plan' && <Notice kind="err">No pudimos cambiar el cobro mensual. Escríbenos por WhatsApp y lo arreglamos.</Notice>}
          {listings.length === 0 && <Empty cta={{ href: '/publicar', label: 'Publicar mi negocio' }}>Publica tu negocio para escoger un plan.</Empty>}
          {planRows.map(({ l, sub }) => {
            const paid = l.plan !== 'free';
            const name = l.plan === 'premium' ? 'Premium' : l.plan === 'pro' ? 'Pro' : 'Gratis';
            return (
              <div key={l.id} className="drow">
                <div className="top">
                  <span className="t">{l.name}</span>
                  <Chip status={paid ? 'approved' : 'pending'} label={name} />
                </div>
                <span className="m">
                  {!paid
                    ? 'Sube a Pro para salir destacado y primero en búsquedas.'
                    : sub && !sub.cancel_at_period_end
                      ? `Se renueva solo cada mes. Próximo cobro cerca del ${fdate(l.plan_until as string, { day: 'numeric', month: 'long' })}.`
                      : `Activo hasta el ${fdate(l.plan_until as string, { day: 'numeric', month: 'long' })}. No se renueva solo.`}
                </span>
                {paid && (
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }}>
                    {PLAN_PERKS[l.plan === 'premium' ? 'premium' : 'pro'].slice(1).map((x) => <li key={x}>{x}</li>)}
                  </ul>
                )}
                <div className="acts">
                  {!paid && <Link href={`/planes?negocio=${l.id}`} className="btn-s red">Ver planes</Link>}
                  {paid && !sub && <Link href={`/planes?negocio=${l.id}`} className="btn-s red">Renovar</Link>}
                  {paid && sub && (
                    <ActBtn action={planRenewal} fields={{ listing_id: l.id, renew: String(sub.cancel_at_period_end) }} label={sub.cancel_at_period_end ? 'Volver a renovar cada mes' : 'Cancelar renovación'} kind={sub.cancel_at_period_end ? '' : 'ghost'} />
                  )}
                  {paid && <ActBtn action={requestPlanPerk} fields={{ listing_id: l.id, perk: 'tv' }} label="Pedir entrevista en Pichea TV" kind="ghost" />}
                  {l.plan === 'premium' && <ActBtn action={requestPlanPerk} fields={{ listing_id: l.id, perk: 'agency' }} label="Pedir contenido a Pichea Agency" kind="ghost" />}
                  {l.plan === 'premium' && (
                    <a className="btn-s" href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hola Pichea, soy de ${l.name} (Premium) y necesito ayuda.`)}`} target="_blank" rel="noreferrer">Soporte prioritario</a>
                  )}
                </div>
              </div>
            );
          })}
        </Sec>
      )}
      </Frame>
      {tab !== 'resumen' && <PanelShortcuts base="/panel" tab={tab} tabs={dashboardTabs} />}
    </>
  );
  return tab === 'resumen' ? <div className={mobileLight.lightPanel} data-pichea-light-mobile>{vista}</div> : vista;
}
