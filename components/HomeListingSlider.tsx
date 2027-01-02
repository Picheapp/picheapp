'use client';

import { useEffect, useState } from 'react';
import type { DbListing } from '@/lib/db';
import { homePhotoListings, rotateHomeListings, homeRecommendationPriority } from '@/lib/home-listing-rotation';
import { ListingCard } from './ListingCard';

type Item=DbListing & {d?:number};
type Mode='normal'|'recommended'|'distance';

/** Server-rendered pictured candidates; randomize again on every visit without refetching the catalog. */
export default function HomeListingSlider({items,className='hscroll',mode='normal'}:{items:Item[];className?:string;mode?:Mode}){
  const [ordered,setOrdered]=useState(()=>homePhotoListings(items));
  const [failed,setFailed]=useState<Set<string>>(()=>new Set());
  useEffect(()=>{
    setOrdered(mode==='distance'?homePhotoListings(items):rotateHomeListings(items,items.length,Math.random,mode==='recommended'?homeRecommendationPriority:undefined));
  },[items,mode]);
  const visible=ordered.filter(l=>!failed.has(l.id)).slice(0,12);
  if(!visible.length) return null;
  return <div className={className}>
    {visible.map(l=>{
      const card=<ListingCard key={l.id} l={l} onPhotoError={()=>setFailed(prev=>new Set([...prev,l.id]))}/>;
      if(mode==='normal') return card;
      return <div key={l.id} style={{position:'relative',flexShrink:0}}>
        {card}
        {mode==='distance'&&typeof l.d==='number'&&<span className="km-badge">{l.d<1?`${Math.round(l.d*1000)} m`:`${l.d.toFixed(1)} km`}</span>}
      </div>;
    })}
  </div>;
}
