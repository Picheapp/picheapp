import SmartList from '@/components/panel/SmartList';
import { NextStep } from '@/components/NextStep';
import PanelShortcuts from '@/components/PanelShortcuts';
import { ADMIN_CSV_LINK, ADMIN_TOOL_LINKS } from './admin-tool-links';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminReviewQueue } from './review-queue';
import AdminOverview, { readOverviewMetrics } from './AdminOverview';
import { businessTrialEnabled, isPreviewOrDevelopment } from '@/lib/business-trial';
import { DashboardBusinessGrid } from '@/components/DashboardBusinessCard';
import AdminBusinessCard, { type AdminBusinessListing } from './AdminBusinessCard';
import { signedReviewMedia } from '@/lib/review-media';
import { DisplayReviewMedia } from '@/app/negocio/[id]/ReviewMedia';
import { moderateCommunityReport, moderateReviewMedia } from '@/app/actions/community';
import { adAction } from '@/app/actions/pro';
import { ActBtn, Chip, DashHero, DTabs, Empty, Notice, Sec, Stars, Kpis } from '@/components/Dash';
import ZohoFrame from '@/components/panel/ZohoFrame';
import PushToggle from '@/components/PushToggle';
import SettingsHub, { SettingsCard } from '@/components/panel/SettingsHub';
import { db, fdate, ftime, money, requireAdmin, ROLE_LABEL, type Profile } from '@/lib/auth';
import { ccat } from '@/lib/market';
import { adminClaim, adminClassified, adminEvent, adminPayment, adminReview, adminReport, adminUser, importCsv } from '@/app/actions/more';

export const metadata = { title: 'Administración — Pichea' };
export const dynamic = 'force-dynamic';


export default async function Admin({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; status?: string; pagina?: string; ok?: string; error?: string; visibilidad?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab || 'resumen';
  const se = await requireAdmin();
  if (tab === 'estadisticas') redirect('/admin/estadisticas');
  const c = db();
  if (!c) return <Empty>Base de datos no conectada.</Empty>;

  const count = async (table: string, status: string) => {
    const result = await c.from(table).select('id', { count: 'exact', head: true }).eq('status', status);
    return result.error ? null : result.count;
  };

  const [pendL, pendClaims, pendCls, pendEv, reported, openReports, metrics] = await Promise.all([
    count('listings', 'pending'),
    count('claims', 'pending'),
    count('classifieds', 'pending'),
    count('events', 'pending'),
    count('reviews', 'reported'),
    count('reports', 'open'),
    tab === 'resumen' ? readOverviewMetrics(c) : null,
  ]);

  const quality=async(field:'photo_url'|'phone'|'claimed')=>{
    const {count,error}=await c.from('listings').select('id',{count:'exact',head:true}).eq('status','approved')
      .or(field==='claimed'?'claimed.is.null,claimed.eq.false':field+'.is.null,'+field+'.eq.""');
    return error?'—':count??'—';
  };
  const [noPhoto,noPhone,unclaimed]=tab==='resumen'?await Promise.all([quality('photo_url'),quality('phone'),quality('claimed')]):[];
  const queueComplete = [pendL, pendClaims, pendCls, pendEv, reported, openReports].every(value => value !== null);
  const reviewQueue = adminReviewQueue({
    listings: pendL ?? 0, claims: pendClaims ?? 0, classifieds: pendCls ?? 0,
    events: pendEv ?? 0, reviews: reported ?? 0, reports: openReports ?? 0,
  });
  const queue = reviewQueue.reduce((total, entry) => total + entry.count, 0);

  const dashboardTabs = [
    { key: 'resumen', label: 'Resumen' },
    { key: 'estadisticas', label: 'Estadísticas', href: '/admin/estadisticas' },
    { key: 'tv', label: 'Pichea TV', href: '/admin/tv' },
    ...ADMIN_TOOL_LINKS,
    ...(se.isSys && process.env.PICHEA_CONNECT_ENABLED === '1'
      ? [{ key:'connect', label:'Connect · Tarjetas digitales', href:'/sistema/connect' }] : []),
    { key: 'ofertas', label: 'Ofertas', href: '/admin/ofertas' },
    { key: 'negocios', label: 'Negocios', badge: pendL ?? undefined },
    { key: 'duplicados', label: 'Fichas repetidas', href: '/admin/duplicados' },
    { key: 'reclamos', label: 'Reclamos', badge: pendClaims ?? undefined },
    { key: 'reclamaciones', label: 'Reclamaciones', href: '/admin/reclamaciones' },
    { key: 'clasificados', label: 'Clasificados', badge: pendCls ?? undefined },
    { key: 'eventos', label: 'Eventos', badge: pendEv ?? undefined },
    { key: 'resenas', label: 'Reseñas', badge: reported ?? undefined },
    { key: 'comunidad', label: 'Moderación y Elite', href: '/admin/comunidad' },
    { key: 'reportes', label: 'Reportes', badge: openReports ?? undefined },
    { key: 'usuarios', label: 'Usuarios' },
    { key: 'reservas', label: 'Reservas' },
    { key: 'pagos', label: 'Pagos' },
    { key: 'anuncios', label: 'Anuncios', href: '/admin/anuncios' },
    { key: 'pedidos', label: 'Pedidos' },
    ADMIN_CSV_LINK,
    { key: 'push', label: 'Push', href: '/admin/push' },
    { key: 'ajustes', label: 'Configuración' },
  ];

  return (
    <>
      <DashHero title="Administración" subtitle={queueComplete ? queue === 1 ? "1 pendiente por revisar" : `${queue} pendientes por revisar` : "Pendientes: consulta parcial"} s={se} active="/admin" compactMobile />
      <DTabs
        base="/admin"
        tab={tab}
        tabs={dashboardTabs}
        desktopOnly
      />
      <ZohoFrame base="/admin" tab={tab} tabs={dashboardTabs} subtitle={tab === 'resumen' ? 'Lo que pasa en Pichea y lo que espera revisión' : undefined}>

      {tab === 'resumen' && <NextStep title="Calidad del directorio" hint="Revisa fichas publicadas y corrige datos incompletos antes de destacarlas." actions={[
          ['Prioridad · Sin portada ni teléfono','/admin?tab=negocios&status=both'],['Sin portada · '+noPhoto,'/admin?tab=negocios&status=noPhoto'],['Sin teléfono · '+noPhone,'/admin?tab=negocios&status=noPhone'],['Sin reclamar · '+unclaimed,'/admin?tab=negocios&status=unclaimed'],['Revisar fotos','/admin/revisar-fichas'],
          ...(se.isSys && process.env.PICHEA_CONNECT_ENABLED==='1' ? [['Solicitudes de tarjetas','/sistema/connect#solicitudes'] as [string,string]]:[])
        ]}/>}
      {tab === 'resumen' && <AdminOverview metrics={metrics} entries={reviewQueue} queueComplete={queueComplete} />}
      {tab === 'resumen' && <PanelShortcuts base="/admin" tab={tab} tabs={dashboardTabs} />}
      {tab === 'negocios' && sp.visibilidad === 'retirada' && <Notice>Ficha retirada del directorio. Puedes volver a publicarla desde Por aprobar.</Notice>}
      {tab === 'negocios' && sp.visibilidad === 'error' && <Notice kind="err">No pudimos retirar esa ficha. Confirma que todavía esté publicada.</Notice>}
      {tab === 'negocios' && <Negocios c={c} q={typeof sp.q==="string"?sp.q:undefined} status={sp.status} page={Number(sp.pagina)} />}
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
      {tab === 'ajustes' && (
        <SettingsHub
          top={<SettingsCard title="Notificaciones" sub="Recibe en este aparato los avisos de fichas, reportes y reclamos nuevos."><PushToggle /></SettingsCard>}
          groups={[
            { title: 'Contenido', sub: 'Lo que se publica en Pichea', items: [
              { label: 'Notificaciones push', note: 'Envía avisos a los usuarios', href: '/admin/push', icon: 'bell' },
              { label: 'Pichea TV', note: 'Episodios y portada', href: '/admin/tv', icon: 'chart' },
              { label: 'Noticias', note: 'Fuentes y publicaciones', href: '/admin/noticias', icon: 'inbox' },
              { label: 'Ofertas', note: 'Ofertas pagadas y su estado', href: '/admin/ofertas', icon: 'star' },
            ] },
            { title: 'Directorio y moderación', sub: 'Calidad de las fichas y de la comunidad', items: [
              { label: 'Revisar fotos de fichas', note: 'Portadas y fotos por aprobar', href: '/admin/revisar-fichas', icon: 'brush' },
              { label: 'Usuarios', note: 'Buscar, bloquear y cambiar roles', href: '/admin?tab=usuarios', icon: 'team' },
              { label: 'Reportes', note: 'Lo que la gente reportó', href: '/admin?tab=reportes', icon: 'inbox' },
              { label: 'Moderación y Elite', note: 'Reglas de la comunidad', href: '/admin/comunidad', icon: 'check' },
            ] },
            { title: 'Plataforma', sub: se.isSys ? 'Ajustes generales en Sistema' : 'Solo el equipo de Sistema cambia esto', items: se.isSys ? [
              { label: 'Ajustes del sistema', note: 'Precios, comisiones y modo mantenimiento', href: '/sistema?tab=ajustes', icon: 'gear' },
              { label: 'Inicio y marca', note: 'Portada, colores y textos', href: '/sistema?tab=marca', icon: 'brush' },
              { label: 'Roles', note: 'Quién es admin o moderador', href: '/sistema?tab=roles', icon: 'user' },
            ] : [] },
          ]}
        />
      )}
      {tab !== 'resumen' && <PanelShortcuts base="/admin" tab={tab} tabs={dashboardTabs} />}
      </ZohoFrame>
    </>
  );
}

type C = NonNullable<ReturnType<typeof db>>;

async function Negocios({ c, q, status,page }: { c: C; q?: string; status?: string;page:number }) {
  const current=Number.isSafeInteger(page)&&page>0&&page<100000?page:1;
  const size=40,offset=(current-1)*size;
  const href=(index:number)=>'/admin?'+new URLSearchParams({tab:'negocios',pagina:String(index),...(q?{q}:{}),...(status?{status}:{})}).toString();
  let query = c.from('listings').select('id,name,type,town,address,phone,whatsapp,website,about,status,featured,verified,claimed,photo_url,gallery,plan,plan_until,views');
  if (q) query = query.ilike('name', `%${q.replace(/[%,()]/g, ' ')}%`);
  if (['pending', 'approved', 'rejected'].includes(status || '')) query = query.eq('status', status as string);
  if(status==='both') query=query.eq('status','approved').or('photo_url.is.null,photo_url.eq.""').or('phone.is.null,phone.eq.""');
  if(status==='noPhoto') query=query.eq('status','approved').or('photo_url.is.null,photo_url.eq.""');
  if(status==='noPhone') query=query.eq('status','approved').or('phone.is.null,phone.eq.""');
  if(status==='unclaimed') query=query.eq('status','approved').or('claimed.is.null,claimed.eq.false');
  if (status === 'featured') query = query.eq('featured', true);
  if (status === 'unverified') query = query.eq('verified', false);
  const { data, error } = await query.order('created_at', { ascending: false }).order('id').range(offset,offset+size);
  const showTaxTrial = isPreviewOrDevelopment() || await businessTrialEnabled();
  const more=(data?.length??0)>size;
  const all = ((data as AdminBusinessListing[]) || []).slice(0,size);
  const pagination=<nav aria-label="Páginas de negocios" className="row gap-8">
    {current>1&&<Link href={href(current-1)} className="btn-s ghost">Anterior</Link>}
    <span>Página {current}</span>
    {more&&<Link href={href(current+1)} className="btn-s">Siguiente</Link>}
  </nav>;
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
            { key:'both',label:'Sin portada ni teléfono' },{ key:'noPhoto',label:'Sin portada' },{ key:'noPhone',label:'Sin teléfono' },{ key:'unclaimed',label:'Sin reclamar' },
            { key: 'pending', label: 'Por aprobar' },
            { key: 'approved', label: 'Publicados' },
            { key: 'unverified', label: 'Sin verificar' },
            { key: 'featured', label: 'Destacados' },
            { key: 'rejected', label: 'Rechazados' },
          ].map((filter) => <Link key={filter.key} href={`/admin?tab=negocios${filter.key === 'all' ? '' : `&status=${filter.key}`}${q ? `&q=${encodeURIComponent(q)}` : ''}`} className={(status || 'all') === filter.key ? 'on' : ''}>{filter.label}</Link>)}
        </nav>
        <div style={{ marginTop: 10 }}>
          <Link className="btn-s ghost" href="/admin/revisar-fichas">Revisar fichas y fotos</Link>
          {showTaxTrial && <Link className="btn-s ghost" style={{ marginInlineStart: 8 }} href="/admin/impuestos">Impuestos (prueba)</Link>}
        </div>
        <p className="admin-business-results">{error ? 'No se pudieron cargar los negocios. Verifica la conexión de datos e inténtalo de nuevo.' : `${all.length} negocio(s) en esta página`}</p>
      </Sec>
      {!error&&(more||current>1)&&pagination}
      <Sec title={status==='both'?'Sin portada ni teléfono':status==='noPhoto'?'Publicados sin portada':status==='noPhone'?'Publicados sin teléfono':status==='unclaimed'?'Publicados sin reclamar':status === 'pending' ? 'Negocios por aprobar' : status === 'approved' ? 'Negocios publicados' : status === 'unverified' ? 'Negocios sin verificar' : status === 'featured' ? 'Negocios destacados' : status === 'rejected' ? 'Negocios rechazados' : q ? 'Resultados' : 'Negocios'} right={<span className="sub">{all.length}{more ? '+' : ''}</span>} last>
        {error ? <Empty>No se pudieron cargar los negocios. Revisa la conexión de datos.</Empty> : all.length === 0 ? <Empty>{q ? 'No encontramos negocios con esa búsqueda.' : 'No hay negocios en este filtro.'}</Empty> : <DashboardBusinessGrid>{all.map((l) => <AdminBusinessCard key={l.id} l={l} />)}</DashboardBusinessGrid>}
        {!error&&all.length>0&&(more||current>1)&&pagination}
      </Sec>
    </>
  );
}

async function Reclamos({ c }: { c: C }) {
  const { data } = await c.from('claims').select('id,listing_id,email,name,phone,proof,status,created_at,listings(name,town)').order('created_at', { ascending: false }).limit(80);
  const rows = (data as unknown as { id: string; listing_id: string; email: string; name: string; phone: string; proof: string; status: string; created_at: string; listings: { name: string; town: string } | null }[]) || [];
  return (
    <>
    {rows.length > 0 && <Sec><Kpis items={[{ label: 'Por revisar', value: rows.filter((r) => r.status === 'pending').length, color: rows.some((r) => r.status === 'pending') ? '#F52235' : undefined },{ label: 'Aprobados', value: rows.filter((r) => r.status === 'approved').length },{ label: 'Rechazados', value: rows.filter((r) => r.status === 'rejected').length }]} /></Sec>}
    <Sec title="Reclamos de negocios" last>
      {rows.length === 0 ? (
        <Empty>No hay reclamos.</Empty>
      ) : (
        <SmartList>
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
        </SmartList>
      )}
    </Sec>
    </>
  );
}

async function Clasificados({ c }: { c: C }) {
  const { data } = await c.from('classifieds').select('id,title,category,price,town,description,photo_url,status,boosted,created_at').order('status', { ascending: false }).order('created_at', { ascending: false }).limit(80);
  const rows = (data as { id: string; title: string; category: string; price: number | null; town: string; description: string; photo_url: string | null; status: string; boosted: boolean; created_at: string }[]) || [];
  return (
    <>
    {rows.length > 0 && <Sec><Kpis items={[{ label: 'Por aprobar', value: rows.filter((r) => r.status === 'pending').length, color: rows.some((r) => r.status === 'pending') ? '#F52235' : undefined },{ label: 'Publicados', value: rows.filter((r) => r.status === 'approved').length },{ label: 'Destacados', value: rows.filter((r) => r.boosted).length },{ label: 'Vendidos', value: rows.filter((r) => r.status === 'sold').length }]} /></Sec>}
    <Sec title="Clasificados" last>
      {rows.length === 0 ? (
        <Empty>No hay anuncios.</Empty>
      ) : (
        <SmartList>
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
                <ActBtn action={adminClassified} fields={{ id: r.id, action: 'delete' }} label="Borrar" kind="danger" />
              </div>
            </div>
          ))}
        </SmartList>
      )}
    </Sec>
    </>
  );
}

async function Anuncios({ c }: { c: C }) {
  const { data } = await c.from('ad_campaigns').select('id,headline,placement,days,budget,status,views,clicks,ends,listings(name)').order('created_at', { ascending: false }).limit(80);
  const rows = (data as unknown as { id: string; headline: string; placement: string; days: number; budget: number; status: string; views: number; clicks: number; ends: string | null; listings: { name: string } | null }[]) || [];
  return (
    <>
    {rows.length > 0 && <Sec><Kpis items={[{ label: 'Por aprobar', value: rows.filter((r) => r.status === 'pending').length, color: rows.some((r) => r.status === 'pending') ? '#F52235' : undefined },{ label: 'Activas', value: rows.filter((r) => r.status === 'active').length },{ label: 'Vistas', value: rows.reduce((n, r) => n + r.views, 0).toLocaleString('es-PR') },{ label: 'Clics', value: rows.reduce((n, r) => n + r.clicks, 0).toLocaleString('es-PR') }]} /></Sec>}
    <Sec title="Campañas de anuncios" last>
      {rows.length === 0 ? (
        <Empty>No hay campañas.</Empty>
      ) : (
        <SmartList>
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
        </SmartList>
      )}
    </Sec>
    </>
  );
}

async function Pedidos({ c }: { c: C }) {
  const { data } = await c.from('orders').select('id,code,buyer_name,total,status,paid,created_at,listings(name)').order('created_at', { ascending: false }).limit(100);
  const rows = (data as unknown as { id: string; code: string; buyer_name: string | null; total: number; status: string; paid: boolean; created_at: string; listings: { name: string } | null }[]) || [];
  return (
    <>
    {rows.length > 0 && <Sec><Kpis items={[{ label: 'Pagado', value: money(rows.filter((r) => r.paid).reduce((n, r) => n + Number(r.total || 0), 0)), color: '#1E6B3E' },{ label: 'Sin pagar', value: money(rows.filter((r) => !r.paid && r.status !== 'cancelled').reduce((n, r) => n + Number(r.total || 0), 0)) },{ label: 'Abiertos', value: rows.filter((r) => ['pending', 'confirmed', 'ready'].includes(r.status)).length },{ label: 'Entregados', value: rows.filter((r) => r.status === 'delivered').length }]} /></Sec>}
    <Sec title="Pedidos de las tiendas" last>
      {rows.length === 0 ? (
        <Empty>No hay pedidos.</Empty>
      ) : (
        <SmartList>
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
        </SmartList>
      )}
    </Sec>
    </>
  );
}

async function Eventos({ c }: { c: C }) {
  const { data } = await c.from('events').select('id,title,venue,town,starts_at,price,status,description,series_id').order('status', { ascending: false }).order('starts_at', { ascending: false }).limit(80);
  const rows = (data as { id: string; title: string; venue: string; town: string; starts_at: string; price: number; status: string; description: string; series_id?: string | null }[]) || [];
  return (
    <>
    {rows.length > 0 && <Sec><Kpis items={[{ label: 'Por aprobar', value: rows.filter((r) => r.status === 'pending').length, color: rows.some((r) => r.status === 'pending') ? '#F52235' : undefined },{ label: 'Próximos', value: rows.filter((r) => r.status === 'approved' && new Date(r.starts_at).getTime() > Date.now()).length },{ label: 'Gratis', value: rows.filter((r) => !(Number(r.price) > 0)).length }]} /></Sec>}
    <Sec title="Eventos" last>
      {rows.length === 0 ? (
        <Empty>No hay eventos.</Empty>
      ) : (
        <SmartList>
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
                {!e.series_id && e.status === 'approved' && <ActBtn action={adminEvent} fields={{ id: e.id, action: 'cancel' }} label="Cancelar evento" kind="danger" />}
                {e.series_id && ['pending', 'approved'].includes(e.status) && new Date(e.starts_at).getTime() > Date.now() && (
                  <Link href={`/panel/evento/${e.id}`} className="pill-btn">Editar solo esta fecha</Link>
                )}
              </div>
            </div>
          ))}
        </SmartList>
      )}
    </Sec>
    </>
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
          <ActBtn action={moderateReviewMedia} fields={{id:a.id,operation:'delete'}} label="Eliminar archivo" kind="danger"/>
        </div>
      </div>)}
    </Sec>
    <Sec title="Reseñas" last>
      {rows.length === 0 ? (
        <Empty>No hay reseñas.</Empty>
      ) : (
        <SmartList>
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
                <ActBtn action={adminReview} fields={{ id: r.id, action: 'delete' }} label="Borrar" kind="danger" />
              </div>
            </div>
          ))}
        </SmartList>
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
        <SmartList>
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
        </SmartList>
      </Sec>
    </>
  );
}

async function Reservas({ c }: { c: C }) {
  const { data } = await c.from('bookings').select('id,date,guests,status,user_email,listing_id,listings(name)').order('created_at', { ascending: false }).limit(100);
  const rows = (data as unknown as { id: string; date: string; guests: number; status: string; user_email: string; listing_id: string; listings: { name: string } | null }[]) || [];
  return (
    <>
    {rows.length > 0 && <Sec><Kpis items={[{ label: 'Por confirmar', value: rows.filter((r) => r.status === 'pending').length },{ label: 'Confirmadas', value: rows.filter((r) => r.status === 'confirmed').length },{ label: 'Canceladas', value: rows.filter((r) => r.status === 'cancelled').length },{ label: 'Personas', value: rows.filter((r) => r.status !== 'cancelled').reduce((n, r) => n + r.guests, 0) }]} /></Sec>}
    <Sec title="Reservas recientes" last>
      {rows.length === 0 ? (
        <Empty>No hay reservas.</Empty>
      ) : (
        <SmartList>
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
        </SmartList>
      )}
    </Sec>
    </>
  );
}

async function Pagos({ c }: { c: C }) {
  const { data } = await c.from('payments').select('id,kind,ref,amount,status,provider,created_at,user_id').order('created_at', { ascending: false }).limit(100);
  const rows = (data as { id: string; kind: string; ref: string; amount: number; status: string; provider: string; created_at: string }[]) || [];
  return (
    <>
    {rows.length > 0 && <Sec><Kpis items={[{ label: 'Cobrado', value: money(rows.filter((r) => r.status === 'paid').reduce((n, r) => n + Number(r.amount || 0), 0)), color: '#1E6B3E' },{ label: 'Pendiente', value: money(rows.filter((r) => r.status === 'pending').reduce((n, r) => n + Number(r.amount || 0), 0)), color: rows.some((r) => r.status === 'pending') ? '#F52235' : undefined },{ label: 'Reembolsado', value: money(rows.filter((r) => r.status === 'refunded').reduce((n, r) => n + Number(r.amount || 0), 0)) }]} /></Sec>}
    <Sec title="Pagos" last>
      <div className="info">Pagos “manual”: solicitudes sin tarjeta (ATH Móvil/efectivo). Márcalos pagados cuando recibas el dinero y se activa el plan, boleto o destacado.</div>
      {rows.length === 0 ? (
        <Empty>No hay pagos.</Empty>
      ) : (
        <SmartList>
          {rows.map((p) => (
            <div key={p.id} className="drow">
              <div className="top">
                <span className="t">{p.kind.startsWith('plan:') ? `Plan ${p.kind.slice(5) === 'premium' ? 'Premium' : 'Pro'}` : ({ ticket: 'Boletos', boost: 'Anuncio destacado' } as Record<string, string>)[p.kind] || p.kind}</span>
                <span className="row gap-8"><span className="price">{money(p.amount)}</span><Chip status={p.status} /></span>
              </div>
              <span className="m">
                {p.provider} · {p.ref} · {fdate(p.created_at)}
              </span>
              <div className="acts">
                {p.status === 'pending' && <ActBtn action={adminPayment} fields={{ id: p.id, action: 'paid' }} label="Marcar pagado" kind="green" />}
                {p.status === 'pending' && <ActBtn action={adminPayment} fields={{ id: p.id, action: 'failed' }} label="Anular" kind="ghost" />}
                {p.status === 'paid' && <ActBtn action={adminPayment} fields={{ id: p.id, action: 'refunded' }} label="Marcar reembolsado" kind="ghost" />}
              </div>
            </div>
          ))}
        </SmartList>
      )}
    </Sec>
    </>
  );
}

function Importar({ ok, error }: { ok?: string; error?: string; visibilidad?: string }) {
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
    <>
    {rows.length > 0 && <Sec><Kpis items={[{ label: 'Abiertos', value: rows.filter((r) => r.status === 'open').length, color: rows.some((r) => r.status === 'open') ? '#F52235' : undefined },{ label: 'Resueltos', value: rows.filter((r) => r.status === 'resolved').length },{ label: 'Descartados', value: rows.filter((r) => r.status === 'dismissed').length }]} /></Sec>}
    <Sec title="Reportes de usuarios" last>
      {rows.length === 0 ? (
        <Empty>No hay reportes.</Empty>
      ) : (
        <SmartList>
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
                  {community && <ActBtn action={moderateCommunityReport} fields={{id:r.id}} label="Ocultar contenido" kind="danger"/>}
                  <ActBtn action={adminReport} fields={{ id: r.id, action: 'resolve' }} label="Resuelto" kind="green" />
                  <ActBtn action={adminReport} fields={{ id: r.id, action: 'dismiss' }} label="Descartar" kind="ghost" />
                </div>
              )}
            </div>
          );})}
        </SmartList>
      )}
    </Sec>
    </>
  );
}

