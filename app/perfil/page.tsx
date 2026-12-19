import { PROFILE_TABS } from '@/components/panel/panel-tabs';
import SmartList from '@/components/panel/SmartList';
import ZohoFrame from '@/components/panel/ZohoFrame';
import { NextStep } from '@/components/NextStep';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { T,Tx,LanguageToggle } from '@/components/I18n';
import { ActBtn, Chip, DashHero, DTabs, Empty, Kpis, Notice, Sec, Stars } from '@/components/Dash';
import { ListingRow } from '@/components/ListingCard';
import { db, fdate, ftime, getSession, money, ROLE_LABEL } from '@/lib/auth';
import { fromRow, LISTING_COLUMNS } from '@/lib/db';
import { TASK_CATS, tcat } from '@/lib/market';
import CatIcon from '@/components/CatIcon';
import { fmtSlot } from '@/lib/booking';
import { signOut, setBookingStatus } from '@/app/actions';
import { deleteSearch, readNotifications, updateProfile } from '@/app/actions/more';
import { levelOf } from '@/lib/offers';
import styles from './profile-layout.module.css';
import PushToggle from '@/components/PushToggle';
import ProfileShortcuts from './ProfileShortcuts';

export const metadata = { title: 'Mi cuenta — Pichea' };
export const dynamic = 'force-dynamic';

type Booking = { id: string; date: string; status: string; guests: number; listing_id: string; time: string | null; nights: number | null; amount: number | null; code: string | null; listings: { name: string } | null };
type Ticket = { id: string; code: string; qty: number; status: string; amount: number; events: { title: string; starts_at: string } | null };
type Task = { id: string; title: string; category: string; status: string; created_at: string };
type Review = { id: string; rating: number; body: string; reply: string | null; listing_id: string; listings: { name: string } | null };
type Pay = { id: string; kind: string; amount: number; status: string; provider: string; created_at: string };
type Order = { id: string; code: string; total: number; status: string; paid: boolean; created_at: string; listings: { name: string } | null };
type Voucher = { id: string; code: string; qty: number; amount: number; status: string; created_at: string; deals: { title: string; ends_at?: string | null } | null; listings: { name: string } | null };
type Notif = { id: string; text: string; href: string | null; read: boolean; created_at: string };

// Icono para cada tipo de servicio que se puede pedir (botones rápidos de "Servicios que pedí").
const TASK_ICONS: Record<string, string> = {
  limpieza: 'sparkles', 'lavado-a-presion': 'droplet', mudanza: 'cart', handyman: 'hammer', electricista: 'bolt', plomero: 'wrench',
  'aire-acondicionado': 'snow', jardineria: 'leaf', pintura: 'home', mecanico: 'car', clases: 'book', eventos: 'music', digital: 'monitor', otros: 'grid',
};

const ROLE_EN: Record<keyof typeof ROLE_LABEL, string> = {
  user: 'User',
  business: 'Business owner',
  seller: 'Seller',
  admin: 'Administrator',
  sysadmin: 'System administrator',
};

export default async function Perfil({ searchParams }: { searchParams: Promise<{ tab?: string; reserva?: string; ok?: string; bloqueado?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab || 'resumen';
  const se = await getSession();

  if (!se) {
    return (
      <>
        <header className="hero" style={{ paddingBottom: 28 }}><LanguageToggle className="locale-mobile"/>
          <div className="row gap-12">
            <span style={{ width: 60, height: 60, borderRadius: 20, background: '#2b2b2b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="user" size={28} />
            </span>
            <div>
              <div style={{ fontSize: 20, fontWeight: 800 }}><Tx text="Bienvenido a Pichea"/></div>
              <div className="loc"><T es="Entra para guardar, chatear, reservar y vender" en="Sign in to save, chat, book and sell"/></div>
            </div>
          </div>
          <div className="row gap-8">
            <Link href="/entrar" className="cta" style={{ height: 48, fontSize: 15 }}>
              <Tx text="Iniciar sesión"/>
            </Link>
            <Link href="/entrar" className="cta" style={{ height: 48, fontSize: 15, background: '#000' }}>
              <Tx text="Crear cuenta"/>
            </Link>
          </div>
          <Link href="/negocios" className="cta" style={{ height: 44, fontSize: 14, background: '#2b2b2b' }}>
            🏪 Soy dueño de negocio
          </Link>
        </header>
        <Sec last>
          <div className="panel">
            <h3><Tx text="Instala Pichea"/></h3>
            <p>En iPhone: toca Compartir → “Añadir a pantalla de inicio”. En Android: menú ⋮ → “Instalar app”.</p>
          </div>
        </Sec>
      </>
    );
  }

  const c = db();
  const uid = se.user.id;
  let bookings: Booking[] = [];
  let favs: ReturnType<typeof fromRow>[] = [];
  let tickets: Ticket[] = [];
  let tasks: Task[] = [];
  let reviews: Review[] = [];
  let pays: Pay[] = [];
  let notifs: Notif[] = [];
  let unreadMsgs = 0;
  let searches: { id: string; query: string }[] = [];
  let orders: Order[] = [];
  let vouchers: Voucher[] = [];
  if (c) {
    const { data: ss } = await c.from('saved_searches').select('id,query').eq('user_id', uid).order('created_at', { ascending: false }).limit(30);
    searches = (ss as typeof searches) || [];
    const [b, f, t, k, r, p, n, conv] = await Promise.all([
      c.from('bookings').select('id,date,status,guests,listing_id,time,nights,amount,code,listings(name)').eq('user_id', uid).order('date', { ascending: false }).limit(50),
      c.from('favorites').select('listing_id').eq('user_id', uid).order('created_at', { ascending: false }).limit(60),
      c.from('tickets').select('id,code,qty,status,amount,events(title,starts_at)').eq('user_id', uid).order('created_at', { ascending: false }).limit(50),
      c.from('tasks').select('id,title,category,status,created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(50),
      c.from('reviews').select('id,rating,body,reply,listing_id,listings(name)').eq('user_id', uid).order('created_at', { ascending: false }).limit(50),
      c.from('payments').select('id,kind,amount,status,provider,created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(50),
      c.from('notifications').select('id,text,href,read,created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(60),
      c.from('conversations').select('id').or(`customer_id.eq.${uid},owner_id.eq.${uid}`),
    ]);
    // Compras del Market y ofertas compradas: solo se piden si abres esas secciones.
    if (tab === 'pedidos') {
      const { data: od } = await c.from('orders').select('id,code,total,status,paid,created_at,listings(name)').eq('buyer_id', uid).order('created_at', { ascending: false }).limit(50);
      orders = (od as unknown as Order[]) || [];
    }
    if (tab === 'cupones') {
      const { data: vd } = await c.from('deal_vouchers').select('id,code,qty,amount,status,created_at,deals(title),listings(name)').eq('user_id', uid).in('status', ['paid', 'redeemed']).order('created_at', { ascending: false }).limit(50);
      vouchers = (vd as unknown as Voucher[]) || [];
    }
    bookings = (b.data as unknown as Booking[]) || [];
    tickets = (t.data as unknown as Ticket[]) || [];
    tasks = (k.data as Task[]) || [];
    reviews = (r.data as unknown as Review[]) || [];
    pays = (p.data as Pay[]) || [];
    notifs = (n.data as Notif[]) || [];
    const favIds = ((f.data as { listing_id: string }[]) || []).map((x) => x.listing_id);
    if (favIds.length) {
      const { data } = await c.from('listings').select(LISTING_COLUMNS).in('id', favIds);
      favs = ((data as unknown as Parameters<typeof fromRow>[0][]) || []).map(fromRow);
    }
    const convIds = ((conv.data as { id: string }[]) || []).map((x) => x.id);
    if (convIds.length) {
      const { count } = await c.from('messages').select('id', { count: 'exact', head: true }).in('conversation_id', convIds).neq('sender_id', uid).eq('read', false);
      unreadMsgs = count || 0;
    }
  }
  const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Puerto_Rico'}).format(new Date());
  const upcoming = bookings.filter((b) => b.date >= today && b.status !== 'cancelled');
  const nowPR = new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'America/Puerto_Rico'}).format(new Date());
  const nextVisit = upcoming.filter(b=>b.date>today||!b.time||b.time.slice(0,5)>=nowPR)
    .sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')))[0];
  const unread = notifs.filter((n) => !n.read).length;
  const businessHref = ['business', 'admin', 'sysadmin'].includes(se.profile.role) ? '/panel' : '/publicar';
  const profileTabs = PROFILE_TABS.map((t) => (t.key === 'notificaciones' ? { ...t, badge: unread } : t.key === 'reservas' ? { ...t, badge: upcoming.length } : t.key === 'mensajes' ? { ...t, badge: unreadMsgs } : t.key === 'negocio' ? { ...t, href: businessHref } : t));

  const lvl = levelOf(se.profile.points);
  const lvlPct = lvl.next ? Math.max(4, Math.min(100, Math.round(((se.profile.points - lvl.min) / (lvl.next.min - lvl.min)) * 100))) : 100;
  const activityPreview = (
    <>
      <span className="dtp-top"><T es="Mi actividad" en="My activity" /><Icon name="chevron" size={14} /></span>
      <span className="dtp-pts"><b>{se.profile.points}</b><span>pts · <T es={lvl.name} en={lvl.nameEn} /></span></span>
      <span className="dtp-bar" aria-hidden="true"><i style={{ width: `${lvlPct}%` }} /></span>
      <span className="dtp-rows">
        <span><Icon name="pin" size={13} />{nextVisit ? `${nextVisit.listings?.name || 'Reserva'} · ${fdate(nextVisit.date)}` : <T es="Sin reservas próximas" en="No upcoming bookings" />}</span>
        <span><Icon name="bell" size={13} /><T es="Avisos" en="Notices" />{unread > 0 && <em>{unread}</em>}</span>
        <span><Icon name="heart" size={13} />{favs.length} <T es="favoritos" en="favorites" /></span>
      </span>
    </>
  );

  return (
    <div className={styles.layout}>
      <DashHero
        title={<>{se.name}</>}
        subtitle={<><T es={ROLE_LABEL[se.profile.role]} en={ROLE_EN[se.profile.role]}/> · {se.user.email}</>}
        s={se}
        active="/perfil"
        action={
          <Link href="/mensajes" className="icon-btn" aria-labelledby="profile-messages-label" style={{ position: 'relative' }}>
            <span className={styles.srOnly} id="profile-messages-label"><T es="Mensajes" en="Messages"/></span>
            <Icon name="chat" size={20} />
            {unreadMsgs > 0 && (
              <span style={{ position: 'absolute', top: -4, right: -4, background: '#F52235', borderRadius: 9, fontSize: 11, fontWeight: 800, padding: '1px 6px' }}>{unreadMsgs}</span>
            )}
          </Link>
        }
      />
      <DTabs base="/perfil" tab={tab} tabs={profileTabs} desktopOnly preview={{ key: 'resumen', content: activityPreview }} />
      <div className={styles.content}>
        <ZohoFrame base="/perfil" tab={tab} tabs={profileTabs}>
        {sp.reserva === 'ok' && <Notice>¡Listo! Tu solicitud de reserva se envió al negocio. Te avisamos cuando la confirme.</Notice>}
        {sp.ok && <Notice>Cambios guardados.</Notice>}
        {sp.bloqueado && <Notice kind="err">Tu cuenta está suspendida. Escribe a soporte.</Notice>}

        {tab === 'resumen' && (
          <Sec>
            <div className="panel" style={{ background: 'linear-gradient(135deg,#000000,#2b2b2b)', color: '#fff', border: 0 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#c9d4e3' }}>PICHEA PASS</span>
              <b style={{ fontSize: 32, fontWeight: 900 }}>{se.profile.points} pts</b>
              {(() => {
                const lv = levelOf(se.profile.points);
                return (
                  <>
                    <span style={{ fontSize: 14, fontWeight: 800 }}>
                      <T
                        es={`Nivel ${lv.name}${lv.next ? ` · te faltan ${lv.next.min - se.profile.points} pts para ${lv.next.name}` : ''}`}
                        en={`Level ${lv.nameEn}${lv.next ? ` · ${lv.next.min - se.profile.points} pts to ${lv.next.nameEn}` : ''}`}
                      />
                    </span>
                    {lv.next && (
                      <div className="st-progress" style={{ background: '#333' }}>
                        <i style={{ width: `${Math.min(100, Math.round(((se.profile.points - lv.min) / (lv.next.min - lv.min)) * 100))}%` }} />
                      </div>
                    )}
                    <span style={{ fontSize: 12, color: '#c9d4e3' }}><T es={lv.perk} en={lv.perkEn}/></span>
                  </>
                );
              })()}
              <span style={{ fontSize: 13, color: '#c9d4e3' }}><T es="Gana puntos con reservas confirmadas (+20), reseñas (+10), cupones usados en los negocios (+10), boletos (+5) y compras ($1 = 1 pt)." en="Earn points with confirmed bookings (+20), reviews (+10), coupons redeemed at businesses (+10), tickets (+5) and purchases ($1 = 1 pt)."/></span>
            </div>
          </Sec>
        )}
        {tab==='resumen' && <NextStep title="Mi día" hint={nextVisit ? (nextVisit.listings?.name||'Reserva')+' · '+fdate(nextVisit.date,{weekday:'long',day:'numeric',month:'long'})+(nextVisit.time?' · '+fmtSlot(nextVisit.time):'')+' · Revisa el estado en Reservas.' : 'Aquí encontrarás tus reservas, boletos y cupones para tu próxima salida.'}
          actions={[[nextVisit?'Mis reservas':'Explorar',nextVisit?'/perfil?tab=reservas':'/explorar'],['Boletos','/perfil?tab=boletos'],['Mis pases','/ofertas#mis-pases'],['Puntos','/recompensas'],['Calendario','/perfil/calendario']]} />}
        <ProfileShortcuts tabs={profileTabs} tab={tab} />

        {tab === 'resumen' && (
          <>
            <Sec>
              <Kpis
                items={[
                  { label: 'Próximas reservas', value: upcoming.length },
                  { label: 'Favoritos', value: favs.length },
                  { label: 'Mensajes sin leer', value: unreadMsgs, color: unreadMsgs ? '#F52235' : undefined },
                  { label: 'Boletos', value: tickets.filter((t) => t.status !== 'cancelled').length },
                  { label: 'Servicios pedidos', value: tasks.length },
                  { label: 'Reseñas escritas', value: reviews.length },
                ]}
              />
            </Sec>
            <Sec title="Accesos rápidos" last>
              <div className="panel" style={{ padding: '4px 18px' }}>
                {[
                  ['/mensajes', 'Mensajes'],
                  ['/perfil/colecciones', 'Mis colecciones y visitas'],
                  ['/perfil/comunidad', 'Mi perfil comunitario'],
                  ['/tareas/nueva', 'Pedir un servicio'],
                  ['/vender/nuevo', 'Vender algo'],
                  ['/eventos', 'Ver eventos'],
                  ['/mapa', 'Mapa de negocios'],
                  ['/publicar', 'Publicar mi negocio'],
                ].map(([h, l]) => (
                  <Link key={h} href={h} className="menu-row">
                    {l}
                    <Icon name="chevron" size={18} />
                  </Link>
                ))}
              </div>
            </Sec>
          </>
        )}

        {tab === 'notificaciones' && <PushToggle />}
        {tab === 'notificaciones' && (
          <Sec title="Avisos" right={unread > 0 ? <form action={readNotifications}><button className="btn-s ghost" type="submit">Marcar leídos</button></form> : undefined} last>
            {notifs.length === 0 ? (
              <Empty>No tienes avisos todavía.</Empty>
            ) : (
              <SmartList>
                {notifs.map((n) => (
                  <Link key={n.id} href={n.href || '/perfil'} className="drow" style={n.read ? undefined : { borderColor: '#F52235' }}>
                    <span className="t" style={{ fontSize: 14, fontWeight: n.read ? 600 : 800 }}>{n.text}</span>
                    <span className="m">{ftime(n.created_at)}</span>
                  </Link>
                ))}
              </SmartList>
            )}
          </Sec>
        )}

        {tab === 'reservas' && bookings.length > 0 && <Sec><Kpis items={[{ label: 'Próximas', value: upcoming.length }, { label: 'Por confirmar', value: upcoming.filter((b) => b.status === 'pending').length }, { label: 'Pasadas', value: bookings.filter((b) => b.date < today && b.status !== 'cancelled').length }]} /></Sec>}
        {tab === 'reservas' && (
          <Sec title="Mis reservas" last>
            {bookings.length === 0 ? (
              <Empty cta={{ href: '/explorar', label: 'Buscar negocios' }}>Todavía no tienes reservas.</Empty>
            ) : (
              <SmartList>
                {bookings.map((b) => (
                  <div key={b.id} className="drow">
                    <div className="top">
                      <Link href={`/negocio/${b.listing_id}`} className="t">{b.listings?.name || 'Negocio'}</Link>
                      <Chip status={b.status} />
                    </div>
                    <span className="m">
                      {fdate(b.date, { weekday: 'long', day: 'numeric', month: 'long' })}
                      {b.time ? ` · ${fmtSlot(b.time)}` : ''}
                      {b.nights ? ` · ${b.nights} noche(s)` : ''} · {b.guests} persona(s)
                      {b.amount ? ` · ${money(b.amount)}` : ''}
                    </span>
                    {b.status !== 'cancelled' && b.date >= today && (
                      <div className="acts">
                        {b.code && (
                          <Link href={`/reserva/${b.code}`} className="btn-s">
                            Ver QR
                          </Link>
                        )}
                        <ActBtn action={setBookingStatus} fields={{ id: b.id, status: 'cancelled' }} label="Cancelar" kind="ghost" />
                      </div>
                    )}
                  </div>
                ))}
              </SmartList>
            )}
          </Sec>
        )}

        {tab === 'favoritos' && (
          <Sec title="Favoritos" last>
            {favs.length === 0 ? (
              <Empty cta={{ href: '/explorar', label: 'Explorar' }}>Toca el corazón en un negocio para guardarlo aquí.</Empty>
            ) : (
              <SmartList>
                {favs.map((l) => (
                  <ListingRow key={l.id} l={l} />
                ))}
              </SmartList>
            )}
          </Sec>
        )}

        {tab === 'boletos' && tickets.length > 0 && <Sec><Kpis items={[{ label: 'Listos para usar', value: tickets.filter((t) => t.status === 'paid').length }, { label: 'Usados', value: tickets.filter((t) => t.status === 'used').length }, { label: 'En total', value: tickets.length }]} /></Sec>}
        {tab === 'boletos' && (
          <Sec title="Mis boletos" last>
            {tickets.length === 0 ? (
              <Empty cta={{ href: '/eventos', label: 'Ver eventos' }}>No tienes boletos todavía.</Empty>
            ) : (
              <SmartList>
                {tickets.map((t) => (
                  <Link key={t.id} href={`/boleto/${t.code}`} className="drow">
                    <div className="top">
                      <span className="t">{t.events?.title || 'Evento'}</span>
                      <Chip status={t.status} />
                    </div>
                    <span className="m">
                      {t.events ? ftime(t.events.starts_at) : ''} · {t.qty} boleto(s) · código {t.code}
                    </span>
                  </Link>
                ))}
              </SmartList>
            )}
          </Sec>
        )}

        {tab === 'tareas' && (
          <>
            <Sec>
              <div className={styles.svcBanner}>
                <span className={styles.svcKicker}><T es="Servicios en Pichea" en="Services on Pichea" /></span>
                <h2><T es="Pide un servicio y recibe cotizaciones" en="Request a service and get quotes" /></h2>
                <p><T es="Dinos qué necesitas y los negocios de Pichea te mandan sus precios. Tú comparas y escoges. Pedir es gratis." en="Tell us what you need and Pichea businesses send you their prices. You compare and choose. Requesting is free." /></p>
                <ol className={styles.svcSteps}>
                  <li><b>1</b><span><T es="Escoge el tipo de servicio aquí abajo." en="Pick the type of service below." /></span></li>
                  <li><b>2</b><span><T es="Explica el trabajo: qué es, en qué pueblo, para cuándo y tu presupuesto si lo tienes." en="Describe the job: what it is, which town, when, and your budget if you have one." /></span></li>
                  <li><b>3</b><span><T es="Recibe cotizaciones, habla con el negocio por mensajes y escoge la que más te convenga." en="Get quotes, chat with the business in messages and pick the one that suits you." /></span></li>
                </ol>
                <Link href="/tareas/nueva" className={styles.svcCta}><T es="Pedir un servicio" en="Request a service" /></Link>
              </div>
            </Sec>
            <Sec title="¿Qué necesitas?">
              <div className={styles.svcGrid}>
                {TASK_CATS.map((c) => (
                  <Link key={c.slug} href={`/tareas/nueva?category=${c.slug}`} className={styles.svcQuick}>
                    <span className={styles.svcIc}><CatIcon name={TASK_ICONS[c.slug] || 'grid'} size={22} /></span>
                    <span className={styles.svcLabel}><Tx text={c.label} /></span>
                  </Link>
                ))}
              </div>
            </Sec>
            <Sec title="Servicios que pedí" right={<Link href="/tareas/nueva">+ Pedir</Link>} last>
              {tasks.length === 0 ? (
                <Empty cta={{ href: '/tareas/nueva', label: 'Pedir un servicio' }}>Todavía no has pedido servicios. Escoge uno arriba y en minutos empiezas a recibir cotizaciones.</Empty>
              ) : (
                <SmartList>
                  {tasks.map((t) => (
                    <Link key={t.id} href={`/tareas/${t.id}`} className="drow">
                      <div className="top">
                        <span className="t" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className={styles.svcIcSm}><CatIcon name={TASK_ICONS[t.category] || 'grid'} size={16} /></span>
                          {t.title}
                        </span>
                        <Chip status={t.status} />
                      </div>
                      <span className="m">
                        {tcat(t.category)} · {fdate(t.created_at)} · <T es="Toca para ver cotizaciones" en="Tap to see quotes" />
                      </span>
                    </Link>
                  ))}
                </SmartList>
              )}
            </Sec>
          </>
        )}

        {tab === 'resenas' && reviews.length > 0 && <Sec><Kpis items={[{ label: 'Reseñas', value: reviews.length }, { label: 'Con respuesta', value: reviews.filter((r) => r.reply).length }, { label: 'Tu promedio', value: (reviews.reduce((n, r) => n + r.rating, 0) / reviews.length).toFixed(1) }]} /></Sec>}
        {tab === 'resenas' && (
          <Sec title="Mis reseñas" last>
            {reviews.length === 0 ? (
              <Empty>Cuando reseñes un negocio, aparecerá aquí.</Empty>
            ) : (
              <SmartList>
                {reviews.map((r) => (
                  <Link key={r.id} href={`/negocio/${r.listing_id}#resenas`} className="drow">
                    <div className="top">
                      <span className="t">{r.listings?.name}</span>
                      <Stars n={r.rating} size={13} />
                    </div>
                    {r.body && <span className="m">{r.body}</span>}
                    {r.reply && <span className="m">↳ Respuesta: {r.reply}</span>}
                  </Link>
                ))}
              </SmartList>
            )}
          </Sec>
        )}

        {tab === 'busquedas' && (
          <Sec title="Búsquedas guardadas" last>
            {searches.length === 0 ? (
              <Empty cta={{ href: '/buscar', label: 'Buscar' }}>Guarda una búsqueda para volver a ella con un toque.</Empty>
            ) : (
              <SmartList>
                {searches.map((x) => (
                  <div key={x.id} className="drow">
                    <div className="top">
                      <Link href={`/buscar?q=${encodeURIComponent(x.query)}`} className="t">
                        {x.query}
                      </Link>
                      <ActBtn action={deleteSearch} fields={{ id: x.id }} label="Quitar" kind="ghost" />
                    </div>
                  </div>
                ))}
              </SmartList>
            )}
          </Sec>
        )}

        {tab === 'pedidos' && (
          <Sec title="Mis compras y pedidos" last>
            {orders.length === 0 ? (
              <Empty cta={{ href: '/market', label: 'Ir al Market' }}>Todavía no tienes compras.</Empty>
            ) : (
              <SmartList>
                {orders.map((o) => (
                  <Link key={o.id} href={`/pedido/${o.code}`} className="drow">
                    <div className="top">
                      <span className="t">{o.listings?.name || 'Pedido'}</span>
                      <Chip status={o.status} />
                    </div>
                    <span className="m">{fdate(o.created_at)} · {money(o.total)} · {o.paid ? 'Pagado' : 'Pendiente de pago'} · código {o.code}</span>
                  </Link>
                ))}
              </SmartList>
            )}
          </Sec>
        )}

        {tab === 'cupones' && (
          <Sec title="Cupones guardados" last>
            {vouchers.length === 0 ? (
              <Empty cta={{ href: '/ofertas', label: 'Ver ofertas' }}>Todavía no tienes cupones. Cuando compres una oferta, tu cupón sale aquí.</Empty>
            ) : (
              <SmartList>
                {vouchers.map((v) => (
                  <Link key={v.id} href={`/mi-oferta/${v.code}`} className="drow">
                    <div className="top">
                      <span className="t">{v.deals?.title || 'Oferta'}</span>
                      <Chip status={v.status === 'redeemed' ? 'used' : 'approved'} label={v.status === 'redeemed' ? 'Usado' : 'Listo para usar'} />
                    </div>
                    <span className="m">{v.listings?.name ? `${v.listings.name} · ` : ''}{v.qty} cupón(es) · código {v.code}</span>
                  </Link>
                ))}
              </SmartList>
            )}
          </Sec>
        )}

        {tab === 'salir' && (
          <Sec title="Cerrar sesión" last>
            <p className="sub">Vas a salir de tu cuenta en este equipo. Tus reservas, cupones y favoritos se quedan guardados.</p>
            <form action={signOut}>
              <button className="cta" type="submit" style={{ height: 48, fontSize: 15 }}>Cerrar sesión</button>
            </form>
          </Sec>
        )}

        {tab === 'pagos' && pays.length > 0 && <Sec><Kpis items={[{ label: 'Pagado', value: money(pays.filter((p) => p.status === 'paid').reduce((n, p) => n + Number(p.amount || 0), 0)), color: '#1E6B3E' }, { label: 'Pendiente', value: money(pays.filter((p) => p.status === 'pending').reduce((n, p) => n + Number(p.amount || 0), 0)) }, { label: 'Pagos', value: pays.length }]} /></Sec>}
        {tab === 'pagos' && (
          <Sec title="Pagos" last>
            {pays.length === 0 ? (
              <Empty>No tienes pagos.</Empty>
            ) : (
              <SmartList>
                {pays.map((p) => (
                  <div key={p.id} className="drow">
                    <div className="top">
                      <span className="t">{p.kind.startsWith('plan:') ? `Plan ${p.kind.slice(5)}` : p.kind === 'ticket' ? 'Boletos' : p.kind === 'boost' ? 'Anuncio destacado' : p.kind}</span>
                      <span className="price">{money(p.amount)}</span>
                    </div>
                    <div className="acts">
                      <Chip status={p.status} />
                      <span className="m">
                        {fdate(p.created_at)} · {p.provider}
                      </span>
                    </div>
                  </div>
                ))}
              </SmartList>
            )}
          </Sec>
        )}

        {tab === 'ajustes' && (
          <Sec title="Mi información" last>
            <form action={updateProfile} className="form panel">
              <div className="field">
                <label htmlFor="full_name">Nombre</label>
                <input id="full_name" name="full_name" defaultValue={se.profile.full_name || ''} maxLength={80} />
              </div>
              <div className="field">
                <label htmlFor="phone">Teléfono</label>
                <input id="phone" name="phone" type="tel" defaultValue={se.profile.phone || ''} maxLength={30} />
              </div>
              <button className="cta navy" type="submit" style={{ height: 48, fontSize: 15 }}>
                Guardar
              </button>
            </form>
            <div className="panel">
              <h3><Tx text="Instala Pichea"/></h3>
              <p>En iPhone: toca Compartir → “Añadir a pantalla de inicio”. En Android: menú ⋮ → “Instalar app”.</p>
            </div>
            {se.isAdmin && (
              <Link href="/admin" className="cta navy" style={{ height: 52, fontSize: 15, width: '100%' }}>
                Panel de administración
              </Link>
            )}
            <p><Link href="/eliminar-cuenta">Eliminar mi cuenta de PICHEA</Link></p>
            <form action={signOut}>
              <button className="cta navy" type="submit" style={{ height: 48, fontSize: 15, width: '100%' }}>
                Cerrar sesión
              </button>
            </form>
          </Sec>
        )}
        </ZohoFrame>
      </div>
    </div>
  );
}

