'use client';
import { T,Tx } from './I18n';

import Link from 'next/link';
import { useEffect,useState } from 'react';
import { pickHomePlans,prDay,type HomePlan,type PlanKind } from '@/lib/home-today';
import useHomeTown from './useHomeTown';
import styles from './home-today.module.css';

const labels: Record<PlanKind,{title:string;en:string;icon:string}> = {
  eat: {title:'Para comer',en:'Eat',icon:'🍽️'},
  out: {title:'Para salir',en:'Go out',icon:'🎟️'},
  free: {title:'Sin gastar',en:'Free',icon:'✨'},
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
  if(!cards.length) return null;
  return (
    <section className="section hp-today" aria-labelledby="home-today-title">
      <div className="section-title"><h2 id="home-today-title"><Tx text="¿Qué hacemos hoy?"/></h2><Link href="/radar?period=today"><T es="Ver planes" en="See plans"/></Link></div>
      <div className={styles.grid}>
        {cards.map(card=>{
          const label=labels[card.kind];
          return <Link key={card.kind} href={card.href} className={styles.card}>
            <span className={styles.icon} aria-hidden="true">{label.icon}</span>
            <span className={styles.text}>
              <small><T es={label.title} en={label.en}/></small>
              <strong>{card.name}</strong>
              {card.town && <span>{card.town}</span>}
              {card.note && <span><T es={card.note} en="Check schedule"/></span>}
            </span>
          </Link>;
        })}
      </div>
    </section>
  );
}
