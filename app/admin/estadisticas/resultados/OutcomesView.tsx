import Link from 'next/link';
import type { OutcomeReport } from '@/lib/admin-outcomes';
import styles from './resultados.module.css';

const number=new Intl.NumberFormat('es-PR');
const fmt=(n:number|null|undefined)=>n==null?'—':number.format(n);
const pct=(n:number)=>n.toLocaleString('es-PR',{maximumFractionDigits:1})+' %';
const placementNames:Record<string,string>={home:'Inicio',search:'Búsqueda',listing:'Ficha de negocio',bar:'Franja superior',page:'Banner de sección',hero:'Portada',full:'Pantalla completa',otros:'Otras ubicaciones'};

export function OutcomesView({report,days,demo=false}:{report:OutcomeReport;days:number;demo?:boolean}){
 const {counts:c,retention,ads}=report;
 const items=(xs:[string,string][])=>xs.map(([label,key])=><li key={key}><span>{label}</span><strong>{fmt(c[key])}</strong></li>);
 return <section className={styles.panel} aria-labelledby="outcomes-title">
  <header className={styles.hero}><small>PICHEA · ADMINISTRACIÓN</small><h1 id="outcomes-title">Resultados y conversiones</h1>
   <p>Distingue el interés de las gestiones confirmadas.</p>
   {demo?<strong className={styles.badge}>VISTA DE PRUEBA · DATOS FICTICIOS</strong>:<Link href="/admin/estadisticas">← Estadísticas</Link>}
  </header>
  <nav className={styles.period} aria-label="Periodo de resultados">{[7,30,90].map(d=>demo?<span key={d} className={days===d?styles.selected:undefined}>{d} días</span>:<Link key={d} href={'?dias='+d} aria-current={days===d?'page':undefined} className={days===d?styles.selected:undefined}>{d} días</Link>)}</nav>
  <p className={styles.muted}>Días calendario de Puerto Rico, incluido hoy. Los resultados son conteos, no ingresos. «—» indica que no hay un conteo disponible.</p>
  <div className={styles.metrics} aria-label="Resultados confirmados">
   {[['Reservas confirmadas','confirmed'],['Servicios completados','done'],['Cupones gratis canjeados','freeRedeemed'],['Ofertas pagadas canjeadas','paidRedeemed']].map(([label,key])=><article key={key}><strong>{fmt(c[key])}</strong><span>{label}</span></article>)}
  </div>
  <section className={styles.card}><h2>Etapas del recorrido</h2><p>Conteos independientes, no un embudo atribuido a las mismas personas. El seguimiento de búsquedas y toques es parcial.</p>
   <ol className={styles.funnel}>{items([['Búsquedas registradas','searches'],['Vistas de fichas','views'],['Acciones en fichas','actions']])}</ol>
   <p className={styles.note}>Llamadas, WhatsApp y enlaces externos son señales de intención. Pichea no puede confirmar compras de boleterías externas.</p>
  </section>
  <div className={styles.split}>
   <section className={styles.card}><h2>Reservas</h2><p>Reservas creadas durante el periodo y evaluadas por su estado actual, no por su fecha de confirmación.</p>
    <ul>{items([['Solicitudes','requests'],['Confirmadas con importe $0','freeConfirmed'],['Confirmadas con importe mayor a $0','pricedConfirmed'],['Confirmadas sin importe registrado','unpricedConfirmed'],['Confirmadas con check-in','checkins'],['Cobros de reserva en estado pagado','paidPayments']])}</ul>
    <p className={styles.note}>Importe mayor a $0 no significa pagado. Los cobros son registros de pago, no reservas únicas.</p>
   </section>
   <section className={styles.card}><h2>Servicios y ofertas</h2><p>Servicios y pases creados durante el periodo; los canjes se fechan cuando ocurrieron. Una reserva pagada no es un canje.</p>
    <ul>{items([['Solicitudes de servicio','tasks'],['Servicios adjudicados o completados','assigned'],['Cupones gratis obtenidos','freeClaimed'],['Cupones gratis canjeados','freeRedeemed'],['Pases de oferta creados','paidCreated'],['Pases pagados o ya canjeados','paidConfirmed'],['Ofertas pagadas canjeadas','paidRedeemed']])}</ul>
   </section>
  </div>
  <section className={styles.card}><h2>Retorno de visitantes</h2><p>Primera visita observada entre los últimos 60 días completos. Se cuentan retornos en otro día y solo navegadores cuya ventana ya terminó, no personas ni cuentas.</p>
   {retention?<ul>{([['Dentro de 7 días',retention.d7],['Dentro de 30 días',retention.d30]] as const).map(([label,group])=><li key={label}><span>{label} {group.eligible>0?'· '+fmt(group.returned)+' de '+fmt(group.eligible):'· sin cohortes completas'}</span><strong>{group.eligible>=10?pct(100*group.returned/group.eligible):'—'}</strong></li>)}</ul>:<p>No hay datos completos disponibles.</p>}
   <p className={styles.note}>Se omite el porcentaje con menos de 10 navegadores elegibles.</p>
  </section>
  <section className={styles.card}><h2>Anuncios por ubicación</h2><p>Contadores acumulados de campañas activas y terminadas; el filtro de días no aplica. No representan alcance único, ingresos ni ventas atribuidas.</p>
   {ads?.length?<table className={styles.table}><thead><tr><th>Ubicación</th><th>Vistas</th><th>Clics</th><th>Razón bruta</th></tr></thead><tbody>{ads.map(a=><tr key={a.placement}><th scope="row">{placementNames[a.placement]}</th><td>{fmt(a.views)}</td><td>{fmt(a.clicks)}</td><td>{a.rate==null?'—':pct(a.rate)}</td></tr>)}</tbody></table>:<p>{ads?'No hay campañas activas o terminadas.':'No hay datos completos disponibles.'}</p>}
  </section>
 </section>;
}
