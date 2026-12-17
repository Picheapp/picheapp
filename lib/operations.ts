import 'server-only';
import { db, requireAdmin, requireSession } from '@/lib/auth';
import { parsePeriod, reportingWindow, dailyCounts, summarizeCatalog, sumPaidPayments, number, type CatalogRow } from '@/lib/operations-metrics';

export type Scope = 'admin' | 'merchant';
export type ModuleMetric = { name: string; count: number; detail: string; href: string; icon: string };
type C = NonNullable<ReturnType<typeof db>>;
type Filter = { field: string; ids: string[] };
type StatusRow = { id: string; status: string; created_at: string };
type Booking = StatusRow & { listing_id: string; paid: boolean; amount: number | null; date: string; time: string | null; nights: number | null };
type Order = StatusRow & { listing_id: string; paid: boolean; total: number | null };
type EventRow = StatusRow & { listing_id: string | null; owner_id: string | null };
type Payment = StatusRow & { amount: number; currency: string | null; kind: string };
type Product = { id: string; listing_id: string; active: boolean; stock: number | null };
type Ticket = StatusRow & { event_id: string; qty: number; amount: number | null };
type Invoice = StatusRow & { total: number | null };
const PAGE = 500;
const MAX_PAGES = 100;

// Every query is server-only and uses stable, explicit columns. Never return a fabricated zero
// if a table fails or the report exceeds its safe fetch budget.
async function rows<T>(c: C, table: string, select: string, filter?: Filter, since?: {start: string;end: string}): Promise<T[]> {
  if (filter && !filter.ids.length) return [];
  const out: T[] = [];
  const chunks: (string[] | undefined)[] = filter ? Array.from({length: Math.ceil(filter.ids.length/100)},(_,i) => filter.ids.slice(i*100,i*100+100)) : [undefined];
  for (const ids of chunks) {
    for(let page=0;page<MAX_PAGES;page++){
      let q = c.from(table).select(select).order('id',{ascending:true}).range(page*PAGE,(page+1)*PAGE-1);
      if (filter && ids) q = q.in(filter.field,ids);
      if (since) q = q.gte('created_at',since.start).lt('created_at',since.end);
      const {data,error} = await q;
      if (error || !data) throw new Error('No se pudo consultar ' + table);
      out.push(...(data as unknown as T[]));
      if(data.length<PAGE) break;
      if(page===MAX_PAGES-1) throw new Error('Informe demasiado amplio: ' + table);
    }
  }
  return out;
}
async function exactCount(c:C, table:string, status?:string, filter?:Filter):Promise<number>{
  if(filter && !filter.ids.length) return 0;
  let total=0;
  const chunks: (string[] | undefined)[] = filter ? Array.from({length:Math.ceil(filter.ids.length/100)},(_,i)=>filter.ids.slice(i*100,i*100+100)) : [undefined];
  for(const ids of chunks){
    let q=c.from(table).select('*',{head:true,count:'exact'});
    if(status) q=q.eq('status',status);
    if(filter&&ids) q=q.in(filter.field, ids);
    const {count,error}=await q;
    if(error||count===null) throw new Error('No se pudo contar '+table);
    total+=count;
  }
  return total;
}
const countStatus = (rs:{status:string}[],s:string) => rs.filter(r=>r.status===s).length;
const totalUSD = (values:unknown[]) => values.reduce<number>((n,v)=>n+Math.round(number(v)*100),0)/100;

export async function getOperationsReport(scope: Scope, requestedPeriod: unknown) {
  // Do not accept a caller-provided user ID or role. Both Pages and CSV go through this gate.
  const session = scope === 'admin' ? await requireAdmin('/admin/operaciones') : await requireSession('/panel/estadisticas');
  const c = db();
  if (!c) throw new Error('Base de datos no conectada.');
  const days = parsePeriod(requestedPeriod);
  const window = reportingWindow(days);
  let listingFilter: Filter | undefined;
  if (scope === 'merchant') {
    const userId = session.user.id;
    const owned=await rows<{id:string}>(c,'listings','id',{field:'owner_id',ids:[userId]});
    // Match linked user IDs; for invitations without a linked user, accept only a confirmed email.
    const {data: linked,error: linkedError} = await c.from('listing_team').select('listing_id').eq('user_id',userId).limit(1000);
    if(linkedError || !linked || linked.length===1000) throw new Error('No se pudo verificar el equipo completo.');
    const email = session.user.email_confirmed_at ? session.user.email?.toLowerCase() : undefined;
    const invited = email ? await c.from('listing_team').select('listing_id').eq('email',email).is('user_id',null).limit(1000) : {data:[],error:null};
    if(invited.error || !invited.data || invited.data.length===1000) throw new Error('No se pudo verificar el equipo completo.');
    listingFilter={field:'id',ids:[...new Set([...owned.map(l=>l.id),...linked.map(l=>String(l.listing_id)),...invited.data.map(l=>String(l.listing_id))])]};
  }
  const listings=await rows<CatalogRow>(c,'listings','id,name,category,town,status,bookable,booking_mode,lat,lng,views,clicks,claimed,verified,photo_url',listingFilter);
  const ids=listings.map(l=>l.id);
  const byListing = scope==='admin' ? undefined : {field:'listing_id',ids};
  const byOwner = scope==='admin' ? undefined : {field:'owner_id',ids:[session.user.id]};
  const [bookings,orders,products,resources,eventsByListing,otherEvents,classifieds,coupons,ads,invoices,reviews,pendingBookings,pendingOrders] = await Promise.all([
    rows<Booking>(c,'bookings','id,listing_id,status,paid,amount,date,time,nights,created_at',byListing,window),
    rows<Order>(c,'orders','id,listing_id,status,paid,total,created_at',byListing,window),
    rows<Product>(c,'products','id,listing_id,active,stock',byListing),
    rows<{id:string;active:boolean}>(c,'resources','id,active',byListing),
    rows<EventRow>(c,'events','id,listing_id,owner_id,status,created_at',byListing),
    scope==='merchant' ? rows<EventRow>(c,'events','id,listing_id,owner_id,status,created_at',byOwner) : Promise.resolve([]),
    rows<StatusRow>(c,'classifieds','id,status,created_at',byOwner),
    rows<{id:string;active:boolean;uses:number}>(c,'coupons','id,active,uses',byListing),
    rows<StatusRow>(c,'ad_campaigns','id,status,created_at',byListing),
    rows<Invoice>(c,'invoices','id,status,total,created_at',byListing,window),
    rows<StatusRow & {rating:number}>(c,'reviews','id,status,rating,created_at',byListing,window),
    exactCount(c,'bookings','pending',byListing),
    exactCount(c,'orders','pending',byListing),
  ]);
  const events=[...new Map([...eventsByListing,...otherEvents].map(e=>[e.id,e])).values()];
  const byEvent=scope==='admin' ? undefined : {field:'event_id',ids:events.map(e=>e.id)};
  const [tickets, payments, users, tasks, quotes, claims, reports, reportedReviews] = await Promise.all([
    rows<Ticket>(c,'tickets','id,event_id,qty,amount,status,created_at',byEvent,window),
    scope==='admin' ? rows<Payment>(c,'payments','id,amount,currency,kind,status,created_at',undefined,window) : Promise.resolve([]),
    scope==='admin' ? exactCount(c,'profiles') : Promise.resolve(0),
    scope==='admin' ? exactCount(c,'tasks','open') : Promise.resolve(0),
    scope==='admin' ? exactCount(c,'quotes') : Promise.resolve(0),
    scope==='admin' ? exactCount(c,'claims','pending') : Promise.resolve(0),
    scope==='admin' ? exactCount(c,'reports','open') : Promise.resolve(0),
    scope==='admin' ? exactCount(c,'reviews','reported') : Promise.resolve(0),
  ]);
  const catalog=summarizeCatalog(listings);
  const base=scope==='admin'?'/admin':'/panel';
  const admin=scope==='admin';
  const activeProducts=products.filter(p=>p.active);
  const stockOut=activeProducts.filter(p=>p.stock!==null&&number(p.stock)<=0).length;
  const approvedReviews=reviews.filter(r=>r.status==='approved');
  const module = (name:string,count:number,detail:string,href:string,icon:string):ModuleMetric=>({name,count,detail,href,icon});
  const modules = [
    module('Directorio local',catalog.published,catalog.pending+' pendientes de aprobación',base+'?tab=negocios','building'),
    module('Alquileres y estadías',catalog.rentals,'Fichas publicadas de alquiler o estadía',admin?base+'?tab=negocios':'/panel?tab=negocios','home'),
    module('Reservas de mesas',catalog.bookableTables,'Fichas de restaurantes/vida nocturna reservables',base+'?tab=reservas','table'),
    module('Citas y servicios',catalog.bookableServices,'Fichas con horarios y citas activadas',admin?base+'?tab=reservas':'/panel/recursos','calendar'),
    module('Reservas',bookings.length,pendingBookings+' pendientes en total',base+'?tab=reservas','calendar'),
    module('Recursos',resources.filter(r=>r.active).length,'Recursos activos (personal, espacios, equipo)',admin?base+'?tab=negocios':'/panel/recursos','users'),
    module('Tienda',activeProducts.length,stockOut+' agotados con stock controlado',admin?'/admin?tab=pedidos':'/panel/tienda','box'),
    module('Pedidos',orders.length,pendingOrders+' pendientes en total',admin?'/admin?tab=pedidos':'/panel/tienda?tab=pedidos','bag'),
    module('Clasificados',countStatus(classifieds,'approved'),countStatus(classifieds,'pending')+' pendientes de moderación',admin?'/admin?tab=clasificados':'/vender','tag'),
    module('Eventos',countStatus(events,'approved'),countStatus(events,'pending')+' pendientes',base+'?tab=eventos','ticket'),
    module('Boletos',tickets.filter(t=>t.status==='paid'||t.status==='used').reduce((n,t)=>n+number(t.qty),0),'Unidades con estado pagado/usado en el período',base+'?tab=eventos','ticket'),
    module('Cupones',coupons.filter(cp=>cp.active).length,'Cupones activos',admin?'/admin?tab=negocios':'/panel?tab=cupones','tag'),
    module('Anuncios',countStatus(ads,'active'),countStatus(ads,'pending')+' pendientes',admin?'/admin?tab=anuncios':'/panel/anuncios','megaphone'),
    module('Facturas',invoices.length,'Emitidas en el período',admin?'/admin?tab=negocios':'/panel/facturas','invoice'),
    module('Reseñas',approvedReviews.length,'Aprobadas en el período',base+'?tab=resenas','star'),
    ...(admin?[module('Solicitudes de servicio',tasks,quotes+' cotizaciones históricas','/tareas','tool'),module('Usuarios',users,'Perfiles registrados','/admin?tab=usuarios','users'),module('Pagos',countStatus(payments,'paid'),'Registros pagados en el período','/admin?tab=pagos','wallet')]:[]),
  ];
  return {
    scope,days,asOf:new Date().toISOString(),catalog,modules,
    bookings:bookings.length,orders:orders.length,pendingBookings,pendingOrders,
    paidBookings:totalUSD(bookings.filter(b=>b.paid&&b.status!=='cancelled').map(b=>b.amount)),
    flaggedPaidOrders:totalUSD(orders.filter(o=>o.paid&&o.status!=='cancelled').map(o=>o.total)),
    grossPayments:sumPaidPayments(payments),
    rating:approvedReviews.length?approvedReviews.reduce((n,r)=>n+number(r.rating),0)/approvedReviews.length:null,
    reviewCount:approvedReviews.length,
    queue:admin?{claims,reports,reportedReviews,classifieds:countStatus(classifieds,'pending'),events:countStatus(events,'pending')}:null,
    trend:{bookings:dailyCounts(window.dates,bookings),orders:dailyCounts(window.dates,orders)},
    top:listings.filter(l=>l.status==='approved').sort((a,b)=>number(b.views)-number(a.views)||a.name.localeCompare(b.name)).slice(0,10).map(l=>({id:l.id,name:l.name,town:l.town,category:l.category,views:number(l.views),clicks:number(l.clicks)})),
    issues:admin?listings.filter(l=>l.status==='approved'&&(!l.lat||!l.lng||l.lat<17.5||l.lat>18.7||l.lng< -68||l.lng> -65)).slice(0,12).map(l=>({id:l.id,name:l.name,town:l.town,category:l.category})):[],
  };
}
export type OperationsReport = Awaited<ReturnType<typeof getOperationsReport>>;
