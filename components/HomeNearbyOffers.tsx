'use client';
import { T,Tx } from './I18n';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { townCoords } from '@/lib/towns';
import { distanceKm } from '@/lib/weather-towns';
import type { HomeOffer } from '@/lib/home-offer-cards';
import './home-discovery.css';

const money = new Intl.NumberFormat('es-PR',{style:'currency',currency:'USD'});
const expiry = new Intl.DateTimeFormat('es-PR',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'America/Puerto_Rico'});
const KEY = 'pichea-ubicacion';

export default function HomeNearbyOffers({ offers }: { offers:HomeOffer[] }) {
  const [town,setTown] = useState('');
  const [now,setNow] = useState(0);
  useEffect(() => {
    function sync() { try { setTown(localStorage.getItem(KEY) || ''); } catch {} }
    const update = () => setNow(Date.now());
    sync(); update();
    const clock = window.setInterval(update,30_000);
    window.addEventListener('pichea:home-location-changed',sync);
    window.addEventListener('storage',sync);
    return () => {
      window.clearInterval(clock);
      window.removeEventListener('pichea:home-location-changed',sync);
      window.removeEventListener('storage',sync);
    };
  },[]);
  const point = town ? townCoords(town) : null;
  const available = offers.filter(o => Date.parse(o.endsAt)>now);
  const cards = point ? available.flatMap(o => {
    const geo = o.town && townCoords(o.town);
    return geo ? [{o,km:distanceKm(point,geo)}] : [];
  }).filter(x=>x.km<=25).sort((a,b)=>a.km-b.km).slice(0,3).map(x=>x.o) : available.slice(0,3);
  return (
    <section className="section home-discovery" aria-labelledby="home-nearby-offers">
      <div className="section-title">
        <h2 id="home-nearby-offers"><Tx text="Ofertas cerca de ti"/></h2>
        <Link href="/ofertas"><Tx text="Ver todas"/></Link>
      </div>
      <p className="home-discovery-context">{point ? `Cerca de ${town} · ubicación aproximada` : 'En Puerto Rico · selecciona tu pueblo arriba para ver ofertas cerca.'}</p>
      {cards.length ? <ul className="home-discovery-grid">{cards.map(o => <li key={o.id}>
        <Link className="home-discovery-card" href={'/ofertas/'+encodeURIComponent(o.id)}>
          <span className="home-discovery-chip">{money.format(o.price)}</span>
          <b>{o.title}</b>
          {(o.business || o.town) && <span>{[o.business,o.town].filter(Boolean).join(' · ')}</span>}
          <time dateTime={o.endsAt}>Vence: {expiry.format(new Date(o.endsAt))}</time>
        </Link>
      </li>)}</ul> : <p className="home-discovery-empty">{point ? 'No hay ofertas activas cerca de este pueblo.' : 'No hay ofertas activas para mostrar por ahora.'}</p>}
    </section>
  );
}
