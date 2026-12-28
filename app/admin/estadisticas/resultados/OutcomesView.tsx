import Link from 'next/link';
import Icon, { type IconName } from '@/components/Icon';
import { bookingMix, independentBars } from '@/lib/admin/outcomes-viz';
import type { OutcomeReport } from '@/lib/admin-outcomes';
import styles from './resultados.module.css';

const number=new Intl.NumberFormat('es-PR');
const fmt=(n:number|null|undefined)=>n==null?'—':number.format(n);
const pct=(n:number)=>n.toLocaleString('es-PR',{maximumFractionDigits:1})+' %';
const placementNames:Record<string,string>={home:'Inicio',search:'Búsqueda',listing:'Ficha de negocio',bar:'Franja superior',page:'Banner de sección',hero:'Portada',full:'Pantalla completa',otros:'Otras ubicaciones'};

const intent=[['Búsquedas registradas','searches','search'],['Vistas de fichas','views','grid'],['Acciones en fichas','actions','route']] as const;
const metrics:[string,string,IconName,string][]=[
 ['Reservas confirmadas','confirmed','check','blue'],
 ['Servicios completados','done','grid','violet'],
 ['Cupones gratis canjeados','freeRedeemed','star','teal'],
 ['Ofertas pagadas canjeadas','paidRedeemed','bag','orange'],
];

function DetailTable({rows,counts,caption}:{rows:[string,string][];counts:OutcomeReport['counts'];caption:string}){
 return <table className={styles.table}>
  <caption className={styles.srOnly}>{caption}</caption>
  <thead><tr><th scope="col">Indicador</th><th scope="col">Total</th></tr></thead>
  <tbody>{rows.map(([label,key])=><tr key={key}><th scope="row">{label}</th><td>{fmt(counts[key])}</td></tr>)}</tbody>
 </table>;
}

export function OutcomesView({report,days,demo=false}:{report:OutcomeReport;days:number;demo?:boolean}){
 const {counts:c,retention,ads}=report;
 const bars=independentBars(intent.map(([,key])=>c[key]));
 const mix=bookingMix(c);
 return <section className={styles.panel} aria-labelledby="outcomes-title">
  <header className={styles.hero} data-own-head><small>PICHEA · ADMINISTRACIÓN</small><h1 id="outcomes-title">Resultados y conversiones</h1>
   <p>Distingue el interés de las gestiones confirmadas.</p>
   {demo?<strong className={styles.badge}>VISTA DE PRUEBA · DATOS FICTICIOS</strong>:<Link href="/admin/estadisticas">← Estadísticas</Link>}
  </header>
  <nav className={styles.period} aria-label="Periodo de resultados">{[7,30,90].map(d=>demo?<span key={d} className={days===d?styles.selected:undefined}>{d} días</span>:<Link key={d} href={'?dias='+d} aria-current={days===d?'page':undefined} className={days===d?styles.selected:undefined}>{d} días</Link>)}</nav>
  <p className={styles.muted}>Días calendario de Puerto Rico, incluido hoy. Los resultados son conteos, no ingresos. «—» indica que no hay un conteo disponible.</p>
  <div className={styles.metrics} aria-label="Resultados confirmados">
   {metrics.map(([label,key,icon,tone])=><article key={key} data-tone={tone}><i><Icon name={icon} size={18} /></i><strong>{fmt(c[key])}</strong><span>{label}</span></article>)}
  </div>
  <div className={styles.split}>
   <section className={styles.card} aria-labelledby="intent-title"><p className={styles.eyebrow}>Interés</p><h2 id="intent-title">Actividad en el directorio</h2>
    <p>Conteos independientes. No siguen a las mismas personas y el registro de búsquedas y toques es parcial.</p>
    <ul className={styles.bars}>{intent.map(([label,key,icon],i)=><li key={key} data-tone={['blue','violet','teal'][i]}>
     <span><Icon name={icon} size={16} />{label}</span><strong>{fmt(bars[i].value)}</strong>
     <div className={styles.track} aria-hidden="true">{bars[i].width!==null&&<b style={{width:bars[i].width+'%'}}/>}</div>
    </li>)}</ul>
    <p className={styles.note}>Llamadas, WhatsApp y enlaces externos indican interés, no una venta ni compra de boletos confirmada.</p>
   </section>
   <section className={styles.card} aria-labelledby="mix-title"><p className={styles.eyebrow}>Resultados</p><h2 id="mix-title">Reservas confirmadas por importe</h2>
    <p>Reservas creadas en el periodo y que ahora están confirmadas.</p>
    {mix.kind==='ready'?<div className={styles.mix}>
      <div className={styles.ring} aria-hidden="true" style={{background:`conic-gradient(${mix.parts.filter(p=>p.count>0).map(p=>`${p.color} ${p.start}% ${p.end}%`).join(',')})`}}>
        <div><strong>{fmt(mix.total)}</strong><small>confirmadas</small></div>
      </div>
      <ul className={styles.legend}>{mix.parts.map(part=><li key={part.label}>
       <span><i aria-hidden="true" style={{backgroundColor:part.color}}/>{part.label}</span><strong>{fmt(part.count)} <small>({pct(part.pct)})</small></strong>
      </li>)}</ul>
    </div>:<p className={styles.empty}>{mix.kind==='empty'?'No hubo reservas confirmadas en este periodo.':'No hay un desglose completo para graficar.'}</p>}
    <p className={styles.note}>Un importe mayor a $0 no indica que se haya cobrado.</p>
   </section>
  </div>
  <h2 className={styles.sectionTitle}>Detalle por tipo de gestión</h2>
  <div className={styles.split}>
   <section className={styles.card}><h2>Reservas</h2><p>Reservas creadas durante el periodo y evaluadas por su estado actual, no por su fecha de confirmación.</p>
    <DetailTable caption="Detalle de reservas" counts={c} rows={[['Solicitudes','requests'],['Confirmadas con importe $0','freeConfirmed'],['Confirmadas con importe mayor a $0','pricedConfirmed'],['Confirmadas sin importe registrado','unpricedConfirmed'],['Confirmadas con check-in','checkins'],['Cobros de reserva en estado pagado','paidPayments']]} />
    <p className={styles.note}>Importe mayor a $0 no significa pagado. Los cobros son registros de pago, no reservas únicas.</p>
   </section>
   <section className={styles.card}><h2>Servicios y ofertas</h2><p>Servicios y pases creados durante el periodo; los canjes se fechan cuando ocurrieron. Una reserva pagada no es un canje.</p>
    <DetailTable caption="Detalle de servicios y ofertas" counts={c} rows={[['Solicitudes de servicio','tasks'],['Servicios adjudicados o completados','assigned'],['Cupones gratis obtenidos','freeClaimed'],['Cupones gratis canjeados','freeRedeemed'],['Pases de oferta creados','paidCreated'],['Pases pagados o ya canjeados','paidConfirmed'],['Ofertas pagadas canjeadas','paidRedeemed']]} />
   </section>
  </div>
  <section className={styles.card}><h2>Retorno de visitantes</h2><p>Primera visita observada entre los últimos 60 días completos. Se cuentan retornos en otro día y solo navegadores cuya ventana ya terminó, no personas ni cuentas.</p>
   {retention?<ul>{([['Dentro de 7 días',retention.d7],['Dentro de 30 días',retention.d30]] as const).map(([label,group])=><li key={label}><span>{label} {group.eligible>0?'· '+fmt(group.returned)+' de '+fmt(group.eligible):'· sin cohortes completas'}</span><strong>{group.eligible>=10?pct(100*group.returned/group.eligible):'—'}</strong></li>)}</ul>:<p>No hay datos completos disponibles.</p>}
   <p className={styles.note}>Se omite el porcentaje con menos de 10 navegadores elegibles.</p>
  </section>
  <section className={styles.card}><h2>Anuncios por ubicación</h2><p>Contadores acumulados de campañas activas y terminadas; el filtro de días no aplica. No representan alcance único, ingresos ni ventas atribuidas.</p>
   {ads?.length?<table className={styles.table}><caption className={styles.srOnly}>Rendimiento acumulado por ubicación</caption><thead><tr><th scope="col">Ubicación</th><th scope="col">Vistas</th><th scope="col">Clics</th><th scope="col">Clics / vistas</th></tr></thead><tbody>{ads.map(a=><tr key={a.placement}><th scope="row">{placementNames[a.placement]}</th><td>{fmt(a.views)}</td><td>{fmt(a.clicks)}</td><td>{a.rate==null?'—':pct(a.rate)}</td></tr>)}</tbody></table>:<p>{ads?'No hay campañas activas o terminadas.':'No hay datos completos disponibles.'}</p>}
  </section>
 </section>;
}
