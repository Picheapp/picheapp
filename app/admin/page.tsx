import Link from 'next/link';
import Icon from '@/components/Icon';
import { T } from '@/components/I18n';
import { adminReviewQueue } from './review-queue';
import AdminMobilePulse from './AdminMobilePulse';
import { signedReviewMedia } from '@/lib/review-media';
import { DisplayReviewMedia } from '@/app/negocio/[id]/ReviewMedia';
import { moderateCommunityReport, moderateReviewMedia } from '@/app/actions/community';
import { adAction } from '@/app/actions/pro';
import { ActBtn, Bars, Chip, DashHero, DTabs, Empty, Kpis, Sec, Stars } from '@/components/Dash';
import { db, fdate, ftime, money, requireAdmin, ROLE_LABEL, type Profile } from '@/lib/auth';
import { ccat } from '@/lib/market';
import { adminClaim, adminClassified, adminEvent, adminListing, adminPayment, adminReview, adminReport, adminUser, importCsv } from '@/app/actions/more';

export const metadata = { title: 'Administración — Pichea' };
export const dynamic = 'force-dynamic';

type L = { id: string; name: string; type: string; town: string; address: string; phone: string | null; whatsapp: string | null; website: string | null; about: string; status: string; featured: boolean; verified: boolean; claimed: boolean; photo_url: string | null; bg: string; plan: string; plan_until: string | null; views: number; created_at: string };

const since = (days: number) => new Date(Date.now() - days * 864e5).toISOString();

export default async function Admin({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; status?: string; ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab || 'resumen';
  const se = await requireAdmin();
  const c = db();
  if (!c) return <Empty>Base de datos no conectada.</Empty>;

  const count = async (t: string, col?: string, val?: string, gte?: boolean) => {
    let q = c.from(t).select('*', { count: 'exact', head: true });
    if (col && val !== undefined) q = gte ? q.gte(col, val) : q.eq(col, val);
    const { count: n } = await q;
    return n || 0;
  };

  const openReports = await count('reports', 'status', 'open');
  const [pendL, pendClaims, pendCls, pendEv, reported, users, bookings7, pays] = await Promise.all([
    count('listings', 'status', 'pending'),
    count('claims', 'status', 'pending'),
    count('classifieds', 'status', 'pending'),
    count('events', 'status', 'pending'),
    count('reviews', 'status', 'reported'),
    count('profiles'),
    count('bookings', 'created_at', since(7), true),
    c.from('payments').select('amount,status,created_at').eq('status', 'paid').gte('created_at', since(30)),
  ]);
  const revenue30 = ((pays.data as { amount: number }[]) || []).reduce((n, p) => n + Number(p.amount), 0);

  const reviewQueue = adminReviewQueue({ listings: pendL, claims: pendClaims, classifieds: pendCls, events: pendEv, reviews: reported, reports: openReports });
  const queue = reviewQueue.reduce((total, entry) => total + entry.count, 0);

  return (
    <>
      <DashHero title="Administración" subtitle={queue === 1 ? "1 pendiente por revisar" : `${queue} pendientes por revisar`} s={se} active="/admin" compactMobile />
      <DTabs
        base="/admin"
        tab={tab}
        compactMobile
        tabs={[
          { key: 'resumen', label: 'Resumen' },
          { key: 'estadisticas', label: 'Estadísticas', href: '/admin/estadisticas' },
          { key: 'tv', label: 'Pichea TV', href: '/admin/tv' },
          { key: 'noticias', label: 'Noticias', href: '/admin/noticias' },
          { key: 'ofertas', label: 'Ofertas', href: '/admin/ofertas' },
          { key: 'negocios', label: 'Negocios', badge: pendL },
          { key: 'reclamos', label: 'Reclamos', badge: pendClaims },
          { key: 'reclamaciones', label: 'Reclamaciones', href: '/admin/reclamaciones' },
          { key: 'clasificados', label: 'Clasificados', badge: pendCls },
          { key: 'eventos', label: 'Eventos', badge: pendEv },
          { key: 'resenas', label: 'Reseñas', badge: reported },
          { key: 'comunidad', label: 'Moderación y Elite', href: '/admin/comunidad' },
          { key: 'reportes', label: 'Reportes', badge: openReports },
          { key: 'usuarios', label: 'Usuarios' },
          { key: 'reservas', label: 'Reservas' },
          { key: 'pagos', label: 'Pagos' },
          { key: 'anuncios', label: 'Anuncios', href: '/admin/anuncios' },
          { key: 'pedidos', label: 'Pedidos' },
          { key: 'importar', label: 'Importar' },
          { key: 'push', label: 'Push', href: '/admin/push' },
        ]}
      />

      {tab === 'resumen' && (
        <>
          <AdminMobilePulse />
          <AdminMobileQueue entries={reviewQueue} />
          <section className="section admin-tools">
            <h2 className="admin-mobile-only"><T es="Herramientas del directorio" en="Directory tools" /></h2>
            <Link href="/admin/buscador" className="addbar">
              <span>
                <b>Buscador de negocios</b>
                <small>Busca negocios por pueblo y categoría y guárdalos como pendientes</small>
              </span>
              <span className="addbtn">Abrir</span>
            </Link>
            <Link href="/admin/importer" className="addbar">
              <span>
                <b>Importer de negocios</b>
                <small>Directorios, webs, Google Places y Claude IA: revisa pendientes y apruébalos</small>
              </span>
              <span className="addbtn">Abrir</span>
            </Link>
          </section>
        </>
      )}
      {tab === 'resumen' && <Resumen c={c} k={{ pendL, pendClaims, pendCls, pendEv, reported, users, bookings7, revenue30 }} />}
      {tab === 'negocios' && <Negocios c={c} q={sp.q} status={sp.status} />}
      {tab === 'reclamos' && <Reclamos c={c} />}
      {tab === 'clasificados' && <Clasificados c={c} />}
      {tab === 'eventos' && <Eventos c={c} />}
      {tab === 'resenas' && <Resenas c={c} />}
      {tab === 'reportes' && <Reportes c={c} />}
      {tab === 'usuarios' && <Usuarios c={c} q={sp.q} selfId={se.user.id} isSys={se.isSys} />}
      {tab === 'reservas' && <Reservas c={c} />}
      {tab === 'pagos' && <Pagos c={c} />}
      {tab === 'anuncios' && <Anuncios c={c} />}
      {tab === 'pedidos' && <Pedidos c={c} />}
      {tab === 'importar' && <Importar ok={sp.ok} error={sp.error} />}
    </>
  );
}

function AdminMobileQueue({ entries }: { entries: ReturnType<typeof adminReviewQueue> }) {
  return (
    <section className="section admin-mobile-only admin-review" aria-labelledby="admin-review-heading">
      <h2 id="admin-review-heading"><T es="Por revisar" en="Needs review" /></h2>
      {entries.length ? (
        <ul className="admin-review-list">
          {entries.map(({ key, es, en, href, count }) => (
            <li key={key}>
              <Link href={href}>
                <span className="admin-review-count">{count.toLocaleString('es-PR')}</span>
                <span><T es={es} en={en} /></span>
                <span aria-hidden="true"><Icon name="chevron" size={16} /></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="admin-review-empty"><span aria-hidden="true"><Icon name="check" size={16} /></span><T es="Todo al día" en="All caught up" /></p>
      )}
    </section>
  );
}

type C = NonNullable<ReturnType<typeof db>>;

async function Resumen({ c, k }: { c: C; k: Record<string, number> }) {
  const { data } = await c.from('profiles').select('created_at').gte('created_at', since(7));
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 864e5);
    const iso = d.toISOString().slice(0, 10);
    return { label: d.toLocaleDateString('es-PR', { weekday: 'narrow' }), value: ((data as { created_at: string }[]) || []).filter((r) => r.created_at.slice(0, 10) === iso).length };
  });
  return (
    <>
      <Sec>
        <Kpis
          items={[
            { label: 'Negocios por aprobar', value: k.pendL, color: k.pendL ? '#F52235' : undefined },
            { label: 'Reclamos', value: k.pendClaims, color: k.pendClaims ? '#F52235' : undefined },
            { label: 'Anuncios por aprobar', value: k.pendCls },
            { label: 'Eventos por aprobar', value: k.pendEv },
            { label: 'Reseñas reportadas', value: k.reported },
            { label: 'Usuarios', value: k.users },
            { label: 'Reservas (7 días)', value: k.bookings7 },
            { label: 'Ingresos (30 días)', value: money(k.revenue30), color: '#1E6B3E' },
          ]}
        />
      </Sec>
      <Sec title="Usuarios nuevos (7 días)" last>
        <Bars data={days} />
      </Sec>
    </>
  );
}

async function Negocios({ c, q, status }: { c: C; q?: string; status?: string }) {
  let query = c.from('listings').select('id,name,type,town,address,phone,whatsapp,website,about,status,featured,verified,claimed,photo_url,bg,plan,plan_until,views,created_at');
  if (q) query = query.ilike('name', `%${q.replace(/[%,()]/g, ' ')}%`);
  if (['pending', 'approved', 'rejected'].includes(status || '')) query = query.eq('status', status as string);
  if (status === 'featured') query = query.eq('featured', true);
  if (status === 'unverified') query = query.eq('verified', false);
  const { data, error } = await query.order('created_at', { ascending: false }).limit(q ? 100 : 120);
  const all = (data as L[]) || [];
  const Card = ({ l }: { l: L }) => {
    const cleanPhone = (value: string) => value.split('').filter((char) => char >= '0' && char <= '9').join('');
    const whatsappDigits = cleanPhone(l.whatsapp || l.phone || '');
    const whatsapp = whatsappDigits.length === 10 ? `1${whatsappDigits}` : whatsappDigits;
    const website = l.website ? (l.website.startsWith('http://') || l.website.startsWith('https://') ? l.website : `https://${l.website}`) : null;
    const isPublic = l.status === 'approved';
    return (
      <article className="drow admin-business-card">
        <div className="admin-business-preview">
          {isPublic ? (
            <Link href={`/negocio/${l.id}`} target="_blank" rel="noreferrer" className="admin-business-photo" style={{ backgroundImage: l.photo_url ? `url("${l.photo_url}")` : undefined, backgroundColor: l.bg }} aria-label={`Abrir ficha pública de ${l.name}`}>
              {!l.photo_url && <span className="admin-business-initials">{l.name.slice(0, 1).toUpperCase()}</span>}
              <span className="admin-photo-hint">Abrir ficha ↗</span>
            </Link>
          ) : (
            <div className="admin-business-photo" style={{ backgroundImage: l.photo_url ? `url("${l.photo_url}")` : undefined, backgroundColor: l.bg }} aria-label={`Vista previa de ${l.name}`}>
              {!l.photo_url && <span className="admin-business-initials">{l.name.slice(0, 1).toUpperCase()}</span>}
              <span className="admin-photo-hint">Aún no publicado</span>
            </div>
          )}
          <div className="admin-business-main">
            <div className="admin-business-heading">
              <div className="admin-business-title">
                {isPublic ? <Link href={`/negocio/${l.id}`} target="_blank" rel="noreferrer" className="t">{l.name}</Link> : <span className="t">{l.name}</span>}
                <div className="admin-business-badges">
                  <Chip status={l.status} />
                  {l.verified && <span className="admin-tag verified">Verificado</span>}
                  {l.featured && <span className="admin-tag featured">Destacado</span>}
                  {!l.claimed && <span className="admin-tag">Sin reclamar</span>}
                </div>
              </div>
              <span className="admin-business-views"><b>{Number(l.views || 0).toLocaleString('es-PR')}</b><small>vistas</small></span>
            </div>
            <p className="admin-business-meta"><b>{l.type || 'Negocio'}</b>{l.town ? ` · ${l.town}` : ''}{l.address ? ` · ${l.address}` : ''}</p>
            {l.about && <p className="admin-business-about">{l.about}</p>}
            <div className="admin-business-contact">
              {l.phone && <a className="admin-contact-pill" href={`tel:${cleanPhone(l.phone)}`}>Llamar <span>{l.phone}</span></a>}
              {whatsapp && <a className="admin-contact-pill" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">WhatsApp ↗</a>}
              {website && <a className="admin-contact-pill" href={website} target="_blank" rel="noreferrer">Web ↗</a>}
              <span className="admin-business-date">Añadido {fdate(l.created_at)}</span>
            </div>
          </div>
        </div>
        <div className="acts admin-quick-actions" aria-label={`Acciones para ${l.name}`}>
          {isPublic && <Link href={`/negocio/${l.id}`} target="_blank" rel="noreferrer" className="btn-s ghost">Ficha pública ↗</Link>}
          <Link href={`/panel/editar/${l.id}`} className="btn-s ghost">Editar ficha</Link>
          {l.status === 'pending' ? <>
            <ActBtn action={adminListing} fields={{ id: l.id, action: 'approve' }} label="Aprobar" kind="green" />
            <ActBtn action={adminListing} fields={{ id: l.id, action: 'reject' }} label="Rechazar" kind="ghost" />
            <ActBtn action={adminListing} fields={{ id: l.id, action: 'verify', value: String(!l.verified) }} label={l.verified ? 'Quitar verificación' : 'Verificar'} kind={l.verified ? 'ghost' : 'green'} />
          </> : <>
            {(l.featured || (['pro', 'premium'].includes(l.plan) && !!l.plan_until && new Date(l.plan_until).getTime() > Date.now())) && <ActBtn action={adminListing} fields={{ id: l.id, action: 'feature', value: String(!l.featured) }} label={l.featured ? 'Quitar destacado' : 'Destacar'} kind={l.featured ? 'ghost' : ''} />}
            <ActBtn action={adminListing} fields={{ id: l.id, action: 'verify', value: String(!l.verified) }} label={l.verified ? 'Quitar verificación' : 'Verificar'} kind={l.verified ? 'ghost' : 'green'} />
          </>}
        </div>
        <details className="admin-business-expand">
          <summary>Vista previa de la ficha</summary>
          <div className="admin-expanded-preview">
            <div className="admin-expanded-cover" style={{ backgroundImage: l.photo_url ? `url("${l.photo_url}")` : undefined, backgroundColor: l.bg }}>
              {!l.photo_url && <span>{l.name.slice(0, 1).toUpperCase()}</span>}
              <span className="admin-expanded-status"><Chip status={l.status} /></span>
            </div>
            <div className="admin-expanded-body">
              <p className="admin-expanded-kicker">{l.type || 'Negocio'}{l.town ? ` · ${l.town}` : ''}</p>
              <h3>{l.name}</h3>
              {l.address && <p className="admin-expanded-address">{l.address}</p>}
              <p className="admin-expanded-description">{l.about || 'Este negocio todavía no tiene una descripción.'}</p>
              <div className="admin-expanded-links">
                {l.phone && <a href={`tel:${cleanPhone(l.phone)}`}>Llamar</a>}
                {whatsapp && <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">WhatsApp ↗</a>}
                {website && <a href={website} target="_blank" rel="noreferrer">Sitio web ↗</a>}
                {!l.phone && !whatsapp && !website && <span>Sin datos de contacto</span>}
              </div>
            </div>
          </div>
        </details>
      </article>
    );
  };
  return (
    <>
      <Sec>
        <form className="inline-form" action="/admin">
          <input type="hidden" name="tab" value="negocios" />
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder="Buscar negocio por nombre" aria-label="Buscar" />
          <button className="btn-s" type="submit">
            Buscar
          </button>
        </form>
      </Sec>
      <Sec>
        <nav className="admin-business-filters" aria-label="Filtrar negocios">
          {[
            { key: 'all', label: 'Todos' },
            { key: 'pending', label: 'Por aprobar' },
            { key: 'approved', label: 'Publicados' },
            { key: 'unverified', label: 'Sin verificar' },
            { key: 'featured', label: 'Destacados' },
            { key: 'rejected', label: 'Rechazados' },
          ].map((filter) => <Link key={filter.key} href={`/admin?tab=negocios${filter.key === 'all' ? '' : `&status=${filter.key}`}${q ? `&q=${encodeURIComponent(q)}` : ''}`} className={(status || 'all') === filter.key ? 'on' : ''}>{filter.label}</Link>)}
        </nav>
        <p className="admin-business-results">{error ? 'No se pudieron cargar los negocios. Verifica la conexión de datos e inténtalo de nuevo.' : `${all.length}${all.length >= (q ? 100 : 120) ? '+' : ''} negocio(s) en esta vista`}</p>
      </Sec>
      <Sec title={status === 'pending' ? 'Negocios por aprobar' : status === 'approved' ? 'Negocios publicados' : status === 'unverified' ? 'Negocios sin verificar' : status === 'featured' ? 'Negocios destacados' : status === 'rejected' ? 'Negocios rechazados' : q ? 'Resultados' : 'Negocios'} right={<span className="sub">{all.length}{all.length >= (q ? 100 : 120) ? '+' : ''}</span>} last>
        {error ? <Empty>No se pudieron cargar los negocios. Revisa la conexión de datos.</Empty> : all.length === 0 ? <Empty>{q ? 'No encontramos negocios con esa búsqueda.' : 'No hay negocios en este filtro.'}</Empty> : <div className="list admin-business-list">{all.map((l) => <Card key={l.id} l={l} />)}</div>}
      </Sec>
    </>
  );
}

async function Reclamos({ c }: { c: C }) {
  const { data } = await c.from('claims').select('id,listing_id,email,name,phone,proof,status,created_at,listings(name,town)').order('created_at', { ascending: false }).limit(80);
  const rows = (data as unknown as { id: string; listing_id: string; email: string; name: string; phone: string; proof: string; status: string; created_at: string; listings: { name: string; town: string } | null }[]) || [];
  return (
    <Sec title="Reclamos de negocios" last>
      {rows.length === 0 ? (
        <Empty>No hay reclamos.</Empty>
      ) : (
        <div className="list">
          {rows.map((r) => (
            <div key={r.id} className="drow">
              <div className="top">
                <Link href={`/negocio/${r.listing_id}`} className="t">{r.listings?.name}</Link>
                <Chip status={r.status} />
              </div>
              <span className="m">
                {r.name} · {r.email} · {r.phone} · {fdate(r.created_at)}
              </span>
              {r.proof && <div className="info">{r.proof}</div>}
              {r.status === 'pending' && (
                <div className="acts">
                  <ActBtn action={adminClaim} fields={{ id: r.id, action: 'approve' }} label="Aprobar (dar acceso)" kind="green" />
                  <ActBtn action={adminClaim} fields={{ id: r.id, action: 'reject' }} label="Rechazar" kind="ghost" />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Sec>
  );
}

async function Clasificados({ c }: { c: C }) {
  const { data } = await c.from('classifieds').select('id,title,category,price,town,description,photo_url,status,boosted,created_at').order('status', { ascending: false }).order('created_at', { ascending: false }).limit(80);
  const rows = (data as { id: string; title: string; category: string; price: number | null; town: string; description: string; photo_url: string | null; status: string; boosted: boolean; created_at: string }[]) || [];
  return (
    <Sec title="Clasificados" last>
      {rows.length === 0 ? (
        <Empty>No hay anuncios.</Empty>
      ) : (
        <div className="list">
          {rows.map((r) => (
            <div key={r.id} className="drow">
              <div className="top">
                <div className="row gap-12" style={{ minWidth: 0 }}>
                  <div className="thumb" style={{ width: 52, height: 52, borderRadius: 12, flexShrink: 0, background: r.photo_url ? `center/cover url(${r.photo_url})` : ccat(r.category).bg }} />
                  <div style={{ minWidth: 0 }}>
                    <Link href={`/clasificados/${r.id}`} className="t">{r.title}</Link>
                    <div className="m">
                      {ccat(r.category).label} · {r.price ? money(r.price) : '—'} · {r.town}
                    </div>
                  </div>
                </div>
                <Chip status={r.status} />
              </div>
              {r.status === 'pending' && r.description && <div className="info">{r.description.slice(0, 300)}</div>}
              <div className="acts">
                {r.status === 'pending' && <ActBtn action={adminClassified} fields={{ id: r.id, action: 'approve' }} label="Aprobar" kind="green" />}
                {r.status === 'pending' && <ActBtn action={adminClassified} fields={{ id: r.id, action: 'reject' }} label="Rechazar" kind="ghost" />}
                {r.status === 'approved' && !r.boosted && <ActBtn action={adminClassified} fields={{ id: r.id, action: 'boost' }} label="Destacar" />}
                <ActBtn action={adminClassified} fields={{ id: r.id, action: 'delete' }} label="Borrar" kind="red" />
              </div>
            </div>
          ))}
        </div>
      )}
    </Sec>
  );
}

async function Anuncios({ c }: { c: C }) {
  const { data } = await c.from('ad_campaigns').select('id,headline,placement,days,budget,status,views,clicks,ends,listings(name)').order('created_at', { ascending: false }).limit(80);
  const rows = (data as unknown as { id: string; headline: string; placement: string; days: number; budget: number; status: string; views: number; clicks: number; ends: string | null; listings: { name: string } | null }[]) || [];
  return (
    <Sec title="Campañas de anuncios" last>
      {rows.length === 0 ? (
        <Empty>No hay campañas.</Empty>
      ) : (
        <div className="list">
          {rows.map((a) => (
            <div key={a.id} className="drow">
              <div className="top">
                <span className="t">{a.headline}</span>
                <Chip status={a.status} />
              </div>
              <span className="m">
                {a.listings?.name} · {a.placement === 'home' ? 'Home' : 'Búsqueda'} · {a.days} días · {money(a.budget)} · {a.views} vistas · {a.clicks} clics{a.ends ? ` · hasta ${a.ends}` : ''}
              </span>
              <div className="acts">
                {a.status === 'pending' && <ActBtn action={adAction} fields={{ id: a.id, action: 'approve' }} label="Aprobar (pago recibido)" kind="green" />}
                {a.status === 'pending' && <ActBtn action={adAction} fields={{ id: a.id, action: 'reject' }} label="Rechazar" kind="ghost" />}
              </div>
            </div>
          ))}
        </div>
      )}
    </Sec>
  );
}

async function Pedidos({ c }: { c: C }) {
  const { data } = await c.from('orders').select('id,code,buyer_name,total,status,paid,created_at,listings(name)').order('created_at', { ascending: false }).limit(100);
  const rows = (data as unknown as { id: string; code: string; buyer_name: string | null; total: number; status: string; paid: boolean; created_at: string; listings: { name: string } | null }[]) || [];
  return (
    <Sec title="Pedidos de las tiendas" last>
      {rows.length === 0 ? (
        <Empty>No hay pedidos.</Empty>
      ) : (
        <div className="list">
          {rows.map((o) => (
            <div key={o.id} className="drow">
              <div className="top">
                <Link href={`/pedido/${o.code}`} className="t">
                  {o.code} · {o.listings?.name}
                </Link>
                <Chip status={o.status} />
              </div>
              <span className="m">
                {o.buyer_name} · {money(o.total)} · {o.paid ? 'pagado' : 'sin pagar'} · {fdate(o.created_at)}
              </span>
            </div>
          ))}
        </div>
      )}
    </Sec>
  );
}

async function Eventos({ c }: { c: C }) {
  const { data } = await c.from('events').select('id,title,venue,town,starts_at,price,status,description').order('status', { ascending: false }).order('starts_at', { ascending: false }).limit(80);
  const rows = (data as { id: string; title: string; venue: string; town: string; starts_at: string; price: number; status: string; description: string }[]) || [];
  return (
    <Sec title="Eventos" last>
      {rows.length === 0 ? (
        <Empty>No hay eventos.</Empty>
      ) : (
        <div className="list">
          {rows.map((e) => (
            <div key={e.id} className="drow">
              <div className="top">
                <Link href={`/eventos/${e.id}`} className="t">{e.title}</Link>
                <Chip status={e.status} />
              </div>
              <span className="m" style={{ textTransform: 'capitalize' }}>
                {ftime(e.starts_at)} · {e.venue} {e.town} · {Number(e.price) > 0 ? money(e.price) : 'Gratis'}
              </span>
              {e.status === 'pending' && e.description && <div className="info">{e.description.slice(0, 300)}</div>}
              <div className="acts">
                {e.status === 'pending' && <ActBtn action={adminEvent} fields={{ id: e.id, action: 'approve' }} label="Aprobar" kind="green" />}
                {e.status === 'pending' && <ActBtn action={adminEvent} fields={{ id: e.id, action: 'reject' }} label="Rechazar" kind="ghost" />}
                {e.status === 'approved' && <ActBtn action={adminEvent} fields={{ id: e.id, action: 'cancel' }} label="Cancelar evento" kind="red" />}
              </div>
            </div>
          ))}
        </div>
      )}
    </Sec>
  );
}

async function Resenas({ c }: { c: C }) {
  const { data } = await c.from('reviews').select('id,listing_id,user_name,rating,body,status,created_at,listings(name)').order('status', { ascending: false }).order('created_at', { ascending: false }).limit(80);
  const rows = (data as unknown as { id: string; listing_id: string; user_name: string; rating: number; body: string; status: string; created_at: string; listings: { name: string } | null }[]) || [];
  const {data:media} = await c.from('review_media').select('id,review_id,object_path,mime_type,state').order('created_at',{ascending:false}).limit(100);
  const attachments=await signedReviewMedia(media||[]);
  const byReview=new Map(attachments.map(a=>[a.review_id,a]));
  return (
    <>
    <Sec title="Archivos de clientes">
      {attachments.length===0 && <Empty>No hay archivos para moderar.</Empty>}
      {attachments.map(a=><div key={a.id} className="panel">
        <b>Adjunto {a.state==='pending'?'pendiente':a.state==='approved'?'publicado':'oculto'}</b>
        <DisplayReviewMedia media={a}/>
        <div className="acts">
          {a.state!=='approved' && <ActBtn action={moderateReviewMedia} fields={{id:a.id,operation:'approve'}} label="Aprobar" kind="green"/>}
          {a.state==='approved' && <ActBtn action={moderateReviewMedia} fields={{id:a.id,operation:'hide'}} label="Ocultar" kind="ghost"/>}
          <ActBtn action={moderateReviewMedia} fields={{id:a.id,operation:'delete'}} label="Eliminar archivo" kind="red"/>
        </div>
      </div>)}
    </Sec>
    <Sec title="Reseñas" last>
      {rows.length === 0 ? (
        <Empty>No hay reseñas.</Empty>
      ) : (
        <div className="list">
          {rows.map((r) => (
            <div key={r.id} className="drow">
              <div className="top">
                <span className="t">
                  {r.user_name} → {r.listings?.name}
                </span>
                <Chip status={r.status} />
              </div>
              <Stars n={r.rating} size={13} />
              {r.body && <span className="m">{r.body}</span>}
              {byReview.has(r.id) && <span className="sub">Tiene un archivo adjunto</span>}
              <div className="acts">
                {r.status !== 'hidden' && <ActBtn action={adminReview} fields={{ id: r.id, action: 'hide' }} label="Ocultar" kind="ghost" />}
                {r.status !== 'approved' && <ActBtn action={adminReview} fields={{ id: r.id, action: 'restore' }} label="Restaurar" kind="green" />}
                <ActBtn action={adminReview} fields={{ id: r.id, action: 'delete' }} label="Borrar" kind="red" />
              </div>
            </div>
          ))}
        </div>
      )}
    </Sec>
    </>
  );
}

async function Usuarios({ c, q, selfId, isSys }: { c: C; q?: string; selfId: string; isSys: boolean }) {
  let query = c.from('profiles').select('*');
  if (q) query = query.or(`email.ilike.%${q.replace(/[%,()]/g, ' ')}%,full_name.ilike.%${q.replace(/[%,()]/g, ' ')}%`);
  const { data } = await query.order('created_at', { ascending: false }).limit(100);
  const rows = (data as Profile[]) || [];
  return (
    <>
      <Sec>
        <form className="inline-form" action="/admin">
          <input type="hidden" name="tab" value="usuarios" />
          <input name="q" defaultValue={q} placeholder="Buscar por email o nombre" aria-label="Buscar usuario" />
          <button className="btn-s" type="submit">
            Buscar
          </button>
        </form>
      </Sec>
      <Sec title="Usuarios" right={isSys ? <Link href="/sistema?tab=roles">Cambiar roles</Link> : undefined} last>
        <div className="list">
          {rows.map((u) => (
            <div key={u.id} className="drow">
              <div className="top">
                <span className="t">{u.full_name || u.email}</span>
                <Chip status={u.banned ? 'rejected' : 'approved'} label={u.banned ? 'Suspendido' : ROLE_LABEL[u.role]} />
              </div>
              <span className="m">
                {u.email} · {u.points} pts · desde {fdate(u.created_at)}
              </span>
              {u.id !== selfId && (u.role !== 'sysadmin' || isSys) && (
                <div className="acts">
                  {u.banned ? <ActBtn action={adminUser} fields={{ id: u.id, action: 'unban' }} label="Reactivar" kind="green" /> : <ActBtn action={adminUser} fields={{ id: u.id, action: 'ban' }} label="Suspender" kind="ghost" />}
                </div>
              )}
            </div>
          ))}
        </div>
      </Sec>
    </>
  );
}

async function Reservas({ c }: { c: C }) {
  const { data } = await c.from('bookings').select('id,date,guests,status,user_email,listing_id,listings(name)').order('created_at', { ascending: false }).limit(100);
  const rows = (data as unknown as { id: string; date: string; guests: number; status: string; user_email: string; listing_id: string; listings: { name: string } | null }[]) || [];
  return (
    <Sec title="Reservas recientes" last>
      {rows.length === 0 ? (
        <Empty>No hay reservas.</Empty>
      ) : (
        <div className="list">
          {rows.map((b) => (
            <div key={b.id} className="drow">
              <div className="top">
                <Link href={`/negocio/${b.listing_id}`} className="t">{b.listings?.name}</Link>
                <Chip status={b.status} />
              </div>
              <span className="m">
                {fdate(b.date)} · {b.guests} persona(s) · {b.user_email}
              </span>
            </div>
          ))}
        </div>
      )}
    </Sec>
  );
}

async function Pagos({ c }: { c: C }) {
  const { data } = await c.from('payments').select('id,kind,ref,amount,status,provider,created_at,user_id').order('created_at', { ascending: false }).limit(100);
  const rows = (data as { id: string; kind: string; ref: string; amount: number; status: string; provider: string; created_at: string }[]) || [];
  return (
    <Sec title="Pagos" last>
      <div className="info">Pagos “manual”: solicitudes sin tarjeta (ATH Móvil/efectivo). Márcalos pagados cuando recibas el dinero y se activa el plan, boleto o destacado.</div>
      {rows.length === 0 ? (
        <Empty>No hay pagos.</Empty>
      ) : (
        <div className="list">
          {rows.map((p) => (
            <div key={p.id} className="drow">
              <div className="top">
                <span className="t">{p.kind}</span>
                <span className="price">{money(p.amount)}</span>
              </div>
              <span className="m">
                {p.provider} · {p.ref} · {fdate(p.created_at)}
              </span>
              <div className="acts">
                <Chip status={p.status} />
                {p.status === 'pending' && <ActBtn action={adminPayment} fields={{ id: p.id, action: 'paid' }} label="Marcar pagado" kind="green" />}
                {p.status === 'pending' && <ActBtn action={adminPayment} fields={{ id: p.id, action: 'failed' }} label="Anular" kind="ghost" />}
                {p.status === 'paid' && <ActBtn action={adminPayment} fields={{ id: p.id, action: 'refunded' }} label="Marcar reembolsado" kind="ghost" />}
              </div>
            </div>
          ))}
        </div>
      )}
    </Sec>
  );
}

function Importar({ ok, error }: { ok?: string; error?: string }) {
  return (
    <Sec title="Importar negocios (CSV)" last>
      {ok && <div className="info" style={{ background: '#EAF6EF', color: '#1E6B3E', fontWeight: 700 }}>Listo: {ok} negocios importados.</div>}
      {error && <div className="info" style={{ background: '#FDE2E4', color: '#9B1C1C', fontWeight: 700 }}>{error === 'columnas' ? 'El CSV necesita las columnas nombre y categoria.' : 'El archivo está vacío.'}</div>}
      <form action={importCsv} className="form panel">
        <div className="field">
          <label htmlFor="file">Archivo CSV (Excel → Guardar como CSV)</label>
          <input id="file" name="file" type="file" accept=".csv,text/csv,.txt" />
        </div>
        <div className="field">
          <label htmlFor="csv">…o pega las filas aquí</label>
          <textarea id="csv" name="csv" rows={6} placeholder={'nombre,categoria,pueblo,direccion,telefono,descripcion\nCafé Ejemplo,restaurantes,Ponce,Calle 1,787-000-0000,Café y desayunos'} />
        </div>
        <label className="row gap-8" style={{ fontWeight: 700, fontSize: 14 }}>
          <input type="checkbox" name="publish" style={{ width: 20, height: 20 }} /> Publicar de una vez (si no, quedan por aprobar)
        </label>
        <button className="cta" type="submit" style={{ height: 48, fontSize: 15 }}>
          Importar
        </button>
      </form>
      <div className="info">
        Columnas: <b>nombre</b>, <b>categoria</b> (slug: restaurantes, playas, botes, belleza…), y opcionales tipo, pueblo, direccion, telefono, descripcion, web. Hasta 2,000 filas por archivo. Entran como “No reclamado” para que los dueños los reclamen.
      </div>
    </Sec>
  );
}

async function Reportes({ c }: { c: C }) {
  const { data } = await c.from('reports').select('*').order('status', { ascending: true }).order('created_at', { ascending: false }).limit(100);
  const rows = (data as { id: string; kind: string; ref: string; reason: string; details: string | null; status: string; created_at: string }[]) || [];
  const questionIds = rows.filter(r=>r.kind==='question').map(r=>r.ref);
  const reviewIds = rows.filter(r=>r.kind==='review').map(r=>r.ref);
  const [questions,reviews] = await Promise.all([
    questionIds.length ? c.from('community_questions').select('id,listing_id,question,answer,state').in('id',questionIds) : Promise.resolve({data:[]}),
    reviewIds.length ? c.from('reviews').select('id,listing_id,body,status').in('id',reviewIds) : Promise.resolve({data:[]}),
  ]);
  return (
    <Sec title="Reportes de usuarios" last>
      {rows.length === 0 ? (
        <Empty>No hay reportes.</Empty>
      ) : (
        <div className="list">
          {rows.map((r) => {
            const question = questions.data?.find(q=>q.id===r.ref);
            const review = reviews.data?.find(q=>q.id===r.ref);
            const community = question || review;
            return (
            <div key={r.id} className="drow">
              <div className="top">
                <Link href={community ? `/negocio/${community.listing_id}#${question?'preguntas':'resenas'}` : r.kind === 'listing' ? `/negocio/${r.ref}` : r.kind==='classified' ? `/clasificados/${r.ref}` : '/admin?tab=reportes'} className="t">
                  {r.reason}
                </Link>
                <Chip status={r.status === 'open' ? 'pending' : r.status === 'resolved' ? 'done' : 'cancelled'} label={r.status === 'open' ? 'Abierto' : r.status === 'resolved' ? 'Resuelto' : 'Descartado'} />
              </div>
              <span className="m">
                {r.kind} · {r.ref} · {fdate(r.created_at)}
              </span>
              {r.details && <div className="info">{r.details}</div>}
              {question && <div className="info"><b>{question.question}</b><p>{question.answer}</p></div>}
              {review && <div className="info">{review.body}</div>}
              {r.status === 'open' && (
                <div className="acts">
                  {community && <ActBtn action={moderateCommunityReport} fields={{id:r.id}} label="Ocultar contenido" kind="red"/>}
                  <ActBtn action={adminReport} fields={{ id: r.id, action: 'resolve' }} label="Resuelto" kind="green" />
                  <ActBtn action={adminReport} fields={{ id: r.id, action: 'dismiss' }} label="Descartar" kind="ghost" />
                </div>
              )}
            </div>
          );})}
        </div>
      )}
    </Sec>
  );
}

