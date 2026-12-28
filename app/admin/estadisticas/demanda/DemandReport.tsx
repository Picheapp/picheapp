import Link from 'next/link';
import { categories } from '@/lib/data';
import { BigStats } from '@/components/Charts';
import { Sec } from '@/components/Dash';
import type { summarizeDemand, summarizeAcquisition } from '@/lib/demand-metrics';
import styles from './demanda.module.css';

const labels: Record<string,string> = {google:'Google',instagram:'Instagram',facebook:'Facebook',tiktok:'TikTok',pichea_qr:'QR',referral:'Referidos',newsletter:'Boletín',direct:'Directo o sin referencia',other:'Otro',paid:'Pago etiquetado',organic:'Orgánico',social:'Redes sociales',qr:'Código QR',email:'Correo',unknown:'Sin medio registrado'};
const stat = (v: number|null) => v===null ? '—' : v.toLocaleString('es-PR');

export default function DemandReport({period,tab,demand,acquisition,fixture=false}:{
 period:number; tab:'búsqueda'|'origen';
 demand:ReturnType<typeof summarizeDemand>|null;
 acquisition:ReturnType<typeof summarizeAcquisition>|null;
 fixture?:boolean;
}) {
 const b=fixture?'/qa-demand-fixture':'/admin/estadisticas/demanda';
 const label = tab==='búsqueda'?'Búsquedas sin resolver':'Origen de las visitas';
 const totalAcq=acquisition?.reduce((n,r)=>n+r.sessions,0)??null;
 const channels=acquisition ? new Set(acquisition.map(r=>`${r.source}:${r.medium}`)).size : null;
 return <div className={styles.shell}>
  <header className={styles.hero} data-own-head>
   <span>{fixture?'VISTA DE PRUEBA · DATOS DE EJEMPLO':'ANALÍTICA PRIVADA · PICHEA'}</span>
   <h1>{label}</h1>
   <p>{tab==='búsqueda'?'Distingue falta de resultados de resultados que nadie abrió.':'Distingue campañas etiquetadas, referidos y visitas sin fuente verificable.'}</p>
  </header>
  <nav className={styles.tabs} aria-label="Informes">
   <Link aria-current={tab==='búsqueda'?'page':undefined} href={`${b}?dias=${period}`}>Búsquedas</Link>
   <Link aria-current={tab==='origen'?'page':undefined} href={`${b}?vista=origen&dias=${period}`}>Adquisición</Link>
  </nav>
  <nav className={styles.tabs} aria-label="Periodo">
   {[7,30,90].map(d=><Link aria-current={d===period?'page':undefined} key={d} href={`${b}?dias=${d}${tab==='origen'?'&vista=origen':''}`}>{d} días</Link>)}
  </nav>
  {tab==='búsqueda' ? <>
    <BigStats items={[
     {label:'Búsquedas medidas',value:stat(demand?.totals.searches??null),hint:'Solo navegación que autorizó la medición'},
     {label:'Sin resultados',value:stat(demand?.totals.noResults??null)},
     {label:'Con resultados, sin apertura',value:stat(demand?.totals.noOpen??null),hint:'Sin tocar un resultado en 10 min'},
     {label:'Con apertura registrada',value:stat(demand?.totals.opened??null),hint:'Toque hacia una ficha o evento, no una transacción'},
    ]} />
    <Sec title="Dónde conviene aumentar la oferta">
     {demand?.segments.length ? <ul className={styles.ranking}>{demand.segments.map(x=>{
      const category=categories.find(c=>c.slug===x.category)?.label ?? 'Categoría sin identificar';
      return <li key={`${x.category}:${x.town}`}><strong>{category}</strong><span>{x.town?x.town.replace(/(^|\s)\p{L}/gu,c=>c.toUpperCase()):'Pueblo sin identificar'}</span><small>{x.noResults} sin resultados · {x.noOpen} sin apertura · {x.opened} con apertura</small></li>;
     })}</ul> : <p>{demand?'Todavía no hay datos suficientes por pueblo y categoría. Cada grupo requiere al menos 3 búsquedas medidas.':'No se pudo cargar el periodo completo. No se muestran cifras parciales.'}</p>}
     {!!demand?.pending&&<p>{demand.pending} búsquedas recientes aún están en observación.</p>}
    </Sec>
   </>:<>
    <BigStats items={[
     {label:'Sesiones con origen medido',value:stat(totalAcq),hint:'Primera entrada por pestaña con medición aceptada'},
     {label:'Canales distintos',value:stat(channels),hint:'No cuenta instalaciones ni clics de Search Console'},
    ]}/>
    <Sec title="Canales registrados">
      {acquisition?.length ? <ul className={styles.ranking}>{acquisition.map(x=><li key={`${x.source}:${x.medium}:${x.campaign}`}><strong>{labels[x.source]||x.source}{x.source!==x.medium&&x.source!=='pichea_qr'&&x.medium!=='unknown'?` · ${labels[x.medium]||x.medium}`:''}</strong><span>{x.campaign?`Campaña: ${x.campaign}`:'Sin campaña etiquetada'}</span><small>{stat(x.sessions)} {x.sessions===1?'sesión':'sesiones'}</small></li>)}</ul>:
      <p>{acquisition?'Aún no hay sesiones atribuibles con permiso.':'No se pudo cargar el periodo completo. No se muestran cifras parciales.'}</p>}
    </Sec>
   </>}
   <p className={styles.note}>Las cifras empiezan cuando se activa este informe y alguien da permiso. No se reconstruye el historial ni se guardan consultas escritas, URLs completas ni ubicación exacta para este informe.</p>
 </div>;
}
