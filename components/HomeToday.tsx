'use client';
import { T,Tx } from './I18n';

import Link from 'next/link';
import { useEffect,useState } from 'react';
import { pickHomePlans,prDay,type HomePlan,type PlanKind } from '@/lib/home-today';
import useHomeTown from './useHomeTown';
import styles from './home-today.module.css';

const labels: Record<PlanKind,{title:string;icon:string;empty:string;href:string}> = {
  eat: {title:'Para comer',icon:'🍽️',empty:'Explora restaurantes',href:'/explorar/restaurantes'},
  out: {title:'Para salir',icon:'🎟️',empty:'Explora eventos',href:'/eventos'},
  free: {title:'Sin gastar',icon:'✨',empty:'No hay eventos gratis confirmados para hoy',href:'/eventos'},
};

export default function HomeToday({plans,day}:{plans:HomePlan[];day:string}) {
  const town=useHomeTown();
  const [today,setToday]=useState(day);
  useEffect(()=>{
    const sync=()=>setToday(prDay(new Date()));
    sync();
    const id=window.setInterval(sync,60000);
    return ()=>window.clearInterval(id);
  },[]);
  const cards=pickHomePlans(plans,town,today);
  return (
    <section className="section" aria-labelledby="home-today-title">
      <div className="section-title"><h2 id="home-today-title"><Tx text="¿Qué hacemos hoy?"/></h2></div>
      <div className={styles.grid}>
        {(['eat','out','free'] as const).map(kind=>{
          const card=cards.find(c=>c.kind===kind);
          const label=labels[kind];
          return <Link key={kind} href={card?.href??label.href} className={styles.card}>
            <span className={styles.icon} aria-hidden="true">{label.icon}</span>
            <span className={styles.text}>
              <small><Tx text={label.title}/></small>
              <strong>{card?.name??<Tx text={label.empty}/>}</strong>
              {card?.town && <span>{card.town}</span>}
            </span>
          </Link>;
        })}
      </div>
    </section>
  );
}
