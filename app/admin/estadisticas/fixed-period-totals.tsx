import type { FixedStatsTotals } from '@/lib/admin/stats-periods';
import styles from './fixed-period-totals.module.css';

const periods = [{key:'today',label:'Hoy',note:'Desde medianoche'}, {key:'week',label:'Esta semana',note:'Desde el lunes'}, {key:'all',label:'Histórico',note:'Desde el primer registro'}] as const;
const metrics = [{key:'visits',label:'Visitas registradas'}, {key:'accounts',label:'Usuarios nuevos'}, {key:'listings',label:'Fichas creadas'}] as const;
export default function FixedPeriodTotals({totals}: {totals:FixedStatsTotals}) {
  const hasMissing=Object.values(totals).some(x=>Object.values(x).some(n=>n===null));
  return <>
    <div className={styles.grid}>
      {periods.map(({key,label,note})=><article key={key} className={styles.card} data-period={key}>
        <h3>{label}</h3><p>{note}</p>
        <dl>{metrics.map(metric=><div key={metric.key}><dt>{metric.key==='accounts'&&key==='all'?'Total de usuarios':metric.label}</dt><dd>{totals[key][metric.key]===null ? <abbr title="No disponible">—</abbr> : totals[key][metric.key]?.toLocaleString('es-PR')}</dd></div>)}</dl>
      </article>)}
    </div>
    <p className={styles.note}>Hora de Puerto Rico. Las visitas son sesiones registradas, no personas únicas. Los usuarios son cuentas registradas. Las fichas incluyen todos los estados y solo los registros que siguen en el directorio.{hasMissing?' «—» indica un dato no disponible.':''}</p>
  </>;
}
