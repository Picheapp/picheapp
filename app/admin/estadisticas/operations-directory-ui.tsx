import Link from 'next/link';
import { ageHours, TARGET_HOURS, type QueueRow, type InventoryRow, type directoryHealth, listingGaps } from '@/lib/admin-operations-metrics';
import styles from './operations-directory.module.css';

const fmt = new Intl.NumberFormat('es-PR');
const value=(n:number|null)=>n===null?'—':fmt.format(n);
const dates=new Intl.DateTimeFormat('es-PR',{timeZone:'America/Puerto_Rico',dateStyle:'medium',timeStyle:'short'});
function Head({ title, description, sample }: {title:string;description:string;sample?:boolean}){
  return <header className={styles.header} data-own-head><Link href="/admin/estadisticas">← Estadísticas</Link><h1>{title}</h1><p>{description}</p>{sample&&<strong>Vista de prueba · datos simulados</strong>}</header>;
}
function Summary({ items }: {items:readonly [string,number|null][]}){
  return <dl className={styles.grid}>{items.map(([label,n])=><div key={label}><dt>{label}</dt><dd>{value(n)}</dd></div>)}</dl>;
}
export function OperationsReport({ rows, now, sample }: {rows:QueueRow[];now:number;sample?:boolean}){
  const dated=rows.filter(r=>r.key!=='reviews');
  const sum=(key:'count'|'overdue', entries=rows)=>entries.every(r=>r[key]!==null)?entries.reduce((n,r)=>n+(r[key]??0),0):null;
  return <main className={styles.main}>
    <Head title="Operaciones" description="Qué requiere atención y desde cuándo." sample={sample}/>
    <Summary items={[[ 'Pendientes',sum('count') ],['En espera 24 h o más (colas con fecha)',sum('overdue',dated)]]}/>
    <section className={styles.section} aria-label="Colas operativas"><h2>Colas de revisión</h2>
      <p>Reportes primero; luego las colas con casos de mayor antigüedad.</p>
      {rows.map(r=>{
        const age=ageHours(r.oldest,now);
        const status=r.count===null?'No disponible':r.count===0?'Al día':r.overdue===null?'Antigüedad sin verificar':r.overdue>0?`${fmt.format(r.overdue)} en 24 h o más`:'Dentro de la meta';
        return <article className={styles.queue} key={r.key} data-urgent={r.count!==null&&r.count>0&&(r.key==='reports'||(r.overdue??0)>0)}>
          <div><strong>{r.label} · {value(r.count)}</strong><span>{status}{age!==null&&r.oldest?` · Más antiguo: ${age} h (${dates.format(new Date(r.oldest))})`:''}</span></div>
          <Link href={r.href} prefetch={false} aria-label={`Abrir cola: ${r.label}`}>Abrir cola →</Link>
        </article>;
      })}
    </section>
    <p className={styles.note}>Las {TARGET_HOURS} horas son una meta inicial, no un compromiso contractual. Se mide desde que se creó el caso, no desde la última respuesta. Las reseñas reportadas no tienen fecha de reporte verificable aquí. No inferimos tiempos de resolución.</p>
  </main>;
}
type Score = {views:number|null; actions:number|null; bookings:number|null};
export function DirectoryReport({ inventory, examples, selected, score, sample }: {inventory:ReturnType<typeof directoryHealth>|null;examples:InventoryRow[];selected:InventoryRow|null;score:Score|null;sample?:boolean}){
  return <main className={styles.main}>
    <Head title="Salud del directorio" description="Encuentra fichas publicadas que necesitan atención." sample={sample}/>
    <Summary items={[[ 'Publicadas',inventory?.published??null ],['Reclamadas',inventory?.claimed??null],['Sin foto',inventory?.missingPhoto??null],['Sin horario',inventory?.missingHours??null],['Sin punto de mapa',inventory?.missingPoint??null]]}/>
    <p className={styles.note}>Una coordenada guardada no garantiza que sea exacta. No clasificamos fichas como desactualizadas sin una fecha de verificación confiable.{!inventory?' Totales no disponibles; no se presenta una muestra como si fuera el directorio completo.':''}</p>
    {selected&&<section className={styles.section} aria-label="Ficha de rendimiento"><h2>{selected.name} · últimos 30 días</h2><Summary items={[['Vistas registradas',score?.views??null],['Acciones registradas',score?.actions??null],['Reservas confirmadas',score?.bookings??null]]}/><p>Reservas creadas en el periodo con estado confirmado al consultar. Un clic de llamada o WhatsApp no confirma una conversación ni una venta.</p><Link href={`/negocio/${encodeURIComponent(selected.id)}`} prefetch={false}>Ver ficha pública →</Link></section>}
    <section className={styles.section}><h2>Fichas para revisar</h2>
      {!examples.length&&<p>{inventory?'Sin fichas con datos faltantes.':'No se pudieron cargar ejemplos.'}</p>}
      {examples.map(x=>{
        const g=listingGaps(x);
        return <article key={x.id} className={styles.business}><div><strong>{x.name} · {x.town}</strong><span>{[g.missingPhoto?'Sin foto':null,g.missingHours?'Sin horario':null,g.missingPoint?'Sin punto':null].filter(Boolean).join(' · ')}</span></div><Link href={`/admin/estadisticas/directorio?ficha=${encodeURIComponent(x.id)}`} prefetch={false}>Ver métricas →</Link></article>;
      })}
      <Link href="/admin?tab=negocios&status=approved" prefetch={false}>Abrir negocios aprobados →</Link>
    </section>
  </main>;
}
