import Link from 'next/link';
import type { OperationsReport, Scope } from '@/lib/operations';
import { categories } from '@/lib/data';
import { PERIODS } from '@/lib/operations-metrics';
import styles from './operations.module.css';

const fmt = new Intl.NumberFormat('en-US');
const cash = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const label = (slug: string|null) => categories.find(c=>c.slug===slug)?.label || slug?.replaceAll('-',' ') || 'Sin categoría';
const glyph:Record<string,string> = {building:'▦',home:'⌂',table:'▤',calendar:'◷',users:'◉',box:'▣',bag:'▩',tag:'%',ticket:'▱',megaphone:'◈',invoice:'▧',star:'★',tool:'✦',wallet:'$'};
function Metric({caption,value,detail,red=false}:{caption:string;value:string|number;detail:string;red?:boolean}){
  return <article className={styles.metric}><span>{caption}</span><strong className={red?styles.red:undefined}>{typeof value==='number'?fmt.format(value):value}</strong><small>{detail}</small></article>;
}
function Trend({report}:{report:OperationsReport}){
  const max=Math.max(1,...report.trend.bookings.map(b=>b.value),...report.trend.orders.map(b=>b.value));
  const span=report.trend.bookings.length;
  const any=report.bookings+report.orders>0;
  return <section className={styles.card} aria-labelledby="ops-trend"><div className={styles.cardHeader}><div><h2 id="ops-trend">Actividad por día</h2><p>Reservas y pedidos creados · horas de Puerto Rico</p></div><div className={styles.legend}><i/>Reservas <i/>Pedidos</div></div>
    <div className={styles.chart} aria-label={`${report.bookings} reservas y ${report.orders} pedidos en ${report.days} días`} role="img">
      <div className={styles.axis}><span>{fmt.format(max)}</span><span>{fmt.format(Math.floor(max/2))}</span><span>0</span></div>
      <div className={styles.plot}>
        <div className={styles.bars}>{report.trend.bookings.map((b,i)=><div className={styles.barGroup} key={b.date} title={`${b.date}: ${b.value} reservas, ${report.trend.orders[i].value} pedidos`}><b style={{height:`${100*b.value/max}%`}}/><b style={{height:`${100*report.trend.orders[i].value/max}%`}}/></div>)}</div>
        {!any&&<div className={styles.noActivity}>No hay transacciones registradas en este período.</div>}
        <div className={styles.labels}><span>{report.trend.bookings[0].date.slice(5)}</span><span>{report.trend.bookings[Math.floor(span/2)].date.slice(5)}</span><span>{report.trend.bookings[span-1].date.slice(5)}</span></div>
      </div>
    </div>
    <details className={styles.trendDetails}><summary>Ver datos por día</summary><div className={styles.scroll}><table><thead><tr><th>Fecha</th><th>Reservas</th><th>Pedidos</th></tr></thead><tbody>{report.trend.bookings.map((d,i)=><tr key={d.date}><td>{d.date}</td><td>{d.value}</td><td>{report.trend.orders[i].value}</td></tr>)}</tbody></table></div></details>
  </section>;
}
function Quality({report:r}:{report:OperationsReport}){
  const {catalog:c}=r;
  const checks=[['Coordenadas en PR',c.withCoords],['Fotos registradas',c.withPhoto],['Verificadas',c.verified],['Reclamadas',c.claimed],['Reservables',c.bookable]] as const;
  return <section className={styles.card} aria-labelledby="ops-quality"><div className={styles.cardHeader}><div><h2 id="ops-quality">Calidad del directorio</h2><p>Sobre {fmt.format(c.published)} fichas publicadas · no certifica precisión de dirección</p></div></div>
  {checks.map(([name,n])=>{const pct=c.published?Math.round(n/c.published*100):0;return <div className={styles.progressRow} key={name}><div><span>{name}</span><b>{n} / {c.published} · {pct}%</b></div><div className={styles.progress}><i style={{width:`${pct}%`}}/></div></div>;})}
  </section>;
}
export default function OperationsDashboard({report:r}:{report:OperationsReport}){
  const admin=r.scope==='admin', path=admin?'/admin/operaciones':'/panel/estadisticas';
  const c=r.catalog;
  return <div className={styles.shell}>
    <aside className={styles.rail} aria-label="Navegación de operaciones">
      <Link href={admin?'/admin':'/panel'} className={styles.brand}><span className={styles.logo}>P</span><span>PICHEA<small>{admin?'Administración':'Mi negocio'}</small></span></Link>
      <nav><a className={styles.selected} href="#resumen">Resumen</a><a href="#actividad">Actividad</a><a href="#modulos">Módulos</a><a href="#catalogo">Directorio</a>{admin&&<a href="#revision">Revisión</a>}<Link href={admin?'/admin':'/panel'}>Gestión completa ↗</Link>{admin&&<Link href="/sistema">Configuración ↗</Link>}</nav>
      <div className={styles.railFoot}><span/> Datos de Supabase<br/><small>Consulta de solo lectura</small></div>
    </aside>
    <div className={styles.main} id="resumen">
      <header className={styles.header}><div><div className={styles.eyebrow}>{admin?'Administración general':'Panel comercial'}</div><h1>{admin?'Centro de operaciones':'Estadísticas del negocio'}</h1><p>{admin?'Controla el rendimiento de los negocios y transacciones en PICHEA.':'Consulta el rendimiento de los negocios que administras.'}</p></div><div className={styles.controls}><Link className={styles.export} href={`/api/operations/export?scope=${r.scope}&days=${r.days}`}>↓ Exportar CSV</Link><div className={styles.period} aria-label="Período">{PERIODS.map(p=><Link aria-current={p===r.days?'page':undefined} key={p} href={`${path}?days=${p}`} className={p===r.days?styles.active:''}>{p}d</Link>)}</div></div></header>
      <div className={styles.live}><span/> Actualizado: {new Date(r.asOf).toLocaleString('es-PR',{timeZone:'America/Puerto_Rico',dateStyle:'medium',timeStyle:'short'})} AST</div>
      <div className={styles.metrics}>
        <Metric caption="Fichas publicadas" value={c.published} detail={`${c.total} fichas en el catálogo`}/>
        <Metric caption="Reservas" value={r.bookings} detail={`${r.pendingBookings} pendientes en total`} red={r.pendingBookings>0}/>
        <Metric caption="Pedidos" value={r.orders} detail={`${r.pendingOrders} pendientes en total`}/>
        <Metric caption={admin?'Pagos USD registrados':'Pedidos marcados pagados'} value={cash.format(admin?r.grossPayments:r.flaggedPaidOrders)} detail={admin?'Estado paid; bruto, no utilidad neta':'Marcación interna; no conciliación bancaria'}/>
        <Metric caption="Visitas al perfil" value={c.views} detail="Acumuladas en fichas publicadas"/>
        <Metric caption="Clics de contacto" value={c.clicks} detail="Acumulados en fichas publicadas"/>
      </div>
      <div className={styles.sectionTitle} id="actividad"><h2>Rendimiento</h2><span>Últimos {r.days} días, incluido hoy</span></div>
      <div className={styles.split}><Trend report={r}/><Quality report={r}/></div>
      <div className={styles.sectionTitle} id="modulos"><h2>Módulos de negocio</h2><span>Accesos a los flujos existentes</span></div>
      <div className={styles.modules}>{r.modules.map(m=><Link className={styles.module} href={m.href} key={m.name}><div className={styles.moduleTop}><span className={styles.icon} aria-hidden>{glyph[m.icon]||'•'}</span><span aria-hidden>↗</span></div><strong>{fmt.format(m.count)}</strong><h3>{m.name}</h3><p>{m.detail}</p></Link>)}</div>
      <div className={styles.sectionTitle} id="catalogo"><h2>Inventario y descubrimiento</h2><span>Datos acumulados</span></div>
      <div className={styles.splitWide}>
        <section className={styles.card}><div className={styles.cardHeader}><div><h2>Negocios más vistos</h2><p>Hasta 10 fichas publicadas; visitas acumuladas, no usuarios únicos.</p></div></div>
        {r.top.length?<div className={styles.scroll}><table><thead><tr><th>Negocio</th><th>Visitas</th><th>Clics</th><th>Acción</th></tr></thead><tbody>{r.top.map(l=><tr key={l.id}><td><b>{l.name}</b><small>{l.town||'Puerto Rico'} · {label(l.category)}</small></td><td>{fmt.format(l.views)}</td><td>{fmt.format(l.clicks)}</td><td><Link href={`/panel/editar/${encodeURIComponent(l.id)}`}>Editar →</Link></td></tr>)}</tbody></table></div>:<p className={styles.empty}>Todavía no hay fichas publicadas. <Link href="/publicar">Publicar un negocio</Link>.</p>}
        </section>
        <section className={styles.card}><div className={styles.cardHeader}><div><h2>Categorías principales</h2><p>Volumen de fichas publicadas</p></div></div>
        {c.categories.slice(0,8).map(x=><div className={styles.category} key={x.name}><span>{label(x.name)}</span><div className={styles.progress}><i style={{width:`${c.published?100*x.count/c.published:0}%`}}/></div><b>{x.count}</b></div>)}{c.categories.length===0&&<p className={styles.empty}>No hay categorías con fichas publicadas.</p>}
        </section>
      </div>
      {admin&&r.queue&&<><div className={styles.sectionTitle} id="revision"><h2>Centro de revisión</h2><span>Acciones pendientes en toda la plataforma</span></div><div className={styles.splitWide}>
        <section className={styles.card}><div className={styles.cardHeader}><div><h2>Validar ubicaciones</h2><p>{Math.max(0,c.published-c.withCoords)} fichas sin coordenadas dentro del área de Puerto Rico. No se modifican automáticamente.</p></div></div>
        {r.issues.length?<div className={styles.scroll}><table><thead><tr><th>Ficha</th><th>Municipio</th><th>Acción</th></tr></thead><tbody>{r.issues.map(l=><tr key={l.id}><td>{l.name}</td><td>{l.town||'Sin municipio'}</td><td><Link href={`/panel/editar/${encodeURIComponent(l.id)}`}>Revisar →</Link></td></tr>)}</tbody></table></div>:<p className={styles.empty}>No hay fichas fuera de los rangos definidos.</p>}</section>
        <section className={styles.card}><div className={styles.cardHeader}><h2>Colas de moderación</h2></div>{[
          ['Negocios',c.pending,'/admin?tab=negocios'],['Reclamos',r.queue.claims,'/admin?tab=reclamos'],['Clasificados',r.queue.classifieds,'/admin?tab=clasificados'],['Eventos',r.queue.events,'/admin?tab=eventos'],['Reportes',r.queue.reports,'/admin?tab=reportes'],['Reseñas reportadas',r.queue.reportedReviews,'/admin?tab=resenas']
        ].map(([name,count,href])=><Link key={name} href={String(href)} className={styles.queue}><span>{name}</span><b>{fmt.format(Number(count))} →</b></Link>)}</section>
      </div></>}
      {!admin&&<section className={styles.card}><div className={styles.cardHeader}><div><h2>Ventas y reputación</h2><p>Valores registrados internamente durante el período, no liquidados por el procesador.</p></div></div><div className={styles.metrics}><Metric caption="Reservas marcadas pagadas" value={cash.format(r.paidBookings)} detail="Sin canceladas"/><Metric caption="Pedidos marcados pagados" value={cash.format(r.flaggedPaidOrders)} detail="Sin cancelados"/><Metric caption="Calificación promedio" value={r.rating===null?'—':r.rating.toFixed(1)+' / 5'} detail={`${r.reviewCount} reseñas aprobadas`}/></div></section>}
      <footer className={styles.footer}>PICHEA · Las cifras del catálogo y las colas son acumuladas; las transacciones corresponden al período seleccionado. El panel no inventa transacciones ni ejecuta cobros.</footer>
    </div>
  </div>;
}
export function OperationsError({scope}:{scope:Scope}){
  return <section className={styles.error}><h1>No se pudieron cargar las estadísticas</h1><p>La base de datos no está disponible o una consulta no se completó. No se muestran cifras parciales como si fueran reales.</p><Link href={scope==='admin'?'/admin':'/panel'}>Volver a gestión</Link></section>;
}
