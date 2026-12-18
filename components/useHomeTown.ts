'use client';

import { useEffect, useState } from 'react';
import { weatherTownForHome } from '@/lib/weather-towns';

export default function useHomeTown() {
  const [town,setTown] = useState<string|null>(null);
  useEffect(()=>{
    const sync=()=>{try { setTown(weatherTownForHome(localStorage.getItem('pichea-ubicacion'))); } catch {}};
    const storage=(e:StorageEvent)=>{if(e.key==='pichea-ubicacion'||e.key===null)sync();};
    sync();
    window.addEventListener('pichea:home-location-changed',sync);
    window.addEventListener('storage',storage);
    return ()=>{
      window.removeEventListener('pichea:home-location-changed',sync);
      window.removeEventListener('storage',storage);
    };
  },[]);
  return town;
}
