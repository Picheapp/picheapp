'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import type { AdminPulseData } from '@/lib/admin-pulse';
import styles from './admin-pulse.module.css';

const number = new Intl.NumberFormat('es-PR');
const moment = new Intl.DateTimeFormat('es-PR',{hour:'numeric',minute:'2-digit',timeZone:'America/Puerto_Rico'});
const n = (v: number | null | undefined) => v == null ? '—' : number.format(v);

export default function AdminMobilePulse() {
  const [data,setData] = useState<AdminPulseData | null>(null);
  const [failed,setFailed] = useState(false);

  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 1023px)');
    let inFlight: AbortController | null = null;
    let lastTry = 0;

    function refresh() {
      const visible = document.visibilityState === 'visible';
      const app = document.documentElement.classList.contains('app-mode');
      if ((!mobile.matches && !app) || !visible) {
        inFlight?.abort();
        inFlight = null;
        return;
      }
      if (inFlight || Date.now()-lastTry < 10_000) return;
      const request = new AbortController();
      inFlight = request;
      lastTry = Date.now();
      fetch('/api/admin/pulso',{cache:'no-store',credentials:'same-origin',signal:request.signal})
        .then(r => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json() as Promise<AdminPulseData>;
        })
        .then(payload=>{ if(!request.signal.aborted){setData(payload);setFailed(false);} })
        .catch(error=>{
          if (!request.signal.aborted) {
            if (error.message === '401' || error.message === '403') setData(null);
            setFailed(true);
          }
        })
        .finally(()=>{if(inFlight===request)inFlight=null;});
    }
    refresh();
    const timer = window.setInterval(refresh,60_000);
    document.addEventListener('visibilitychange',refresh);
    mobile.addEventListener('change',refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',refresh);
      mobile.removeEventListener('change',refresh);
      inFlight?.abort();
    };
  },[]);

  return (
    <section className={`section ${styles.pulse}`} aria-labelledby="admin-pulse-title">
      <header className={styles.header}>
        <div><h2 id="admin-pulse-title">Pulso de Pichea</h2><p>{failed ? data ? 'Sin actualizar · última lectura '+moment.format(new Date(data.checkedAt)) : 'Datos no disponibles por ahora' : data ? 'Actualizado '+moment.format(new Date(data.checkedAt))+' · PR' : 'Cargando estadísticas…'}</p></div>
        <Link href="/admin/estadisticas">Ver estadísticas <Icon name="chevron" size={15} /></Link>
      </header>
      <dl className={styles.grid}>
        <div className={styles.activity}><dt><span aria-hidden="true" /> Actividad · últimos 5 min</dt><dd>{n(data?.observed)}</dd><small>Navegadores con actividad registrada</small></div>
        <div className={styles.visits}><dt><Icon name="route" size={14} /> Visitas hoy</dt><dd>{n(data?.visitsToday)}</dd><small>Una por sesión del navegador · hora PR</small></div>
        <div className={styles.actions}><dt><Icon name="filter" size={14} /> Botones más usados</dt><dd>{data?.actions?.length ? data.actions[0].label : data?.actions ? 'Sin toques' : '—'}</dd><small>{data?.actions?.length ? `${n(data.actions[0].count)} toques · últimos 30 días` : 'Acciones en fichas · últimos 30 días'}</small></div>
        <div className={styles.inventory}><dt><Icon name="grid" size={14} /> Negocios publicados</dt><dd>{n(data?.published)}</dd><small>Fichas aprobadas</small></div>
      </dl>
      {!!data?.actions && data.actions.length > 1 && (
        <details className={styles.details}><summary>Ver otros botones del ranking</summary><ol>{data.actions.map(a=><li key={a.kind}>{a.label} <b>{n(a.count)}</b></li>)}</ol></details>
      )}
    </section>
  );
}
