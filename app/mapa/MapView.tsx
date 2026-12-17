'use client';

import CatIcon from '@/components/CatIcon';
import { groupPins } from '@/lib/map-pins';

import { useEffect, useRef, useState } from 'react';

export type Pin = { id: string; name: string; type: string; town: string; lat: number; lng: number; cat: string; color: string; approximate?: boolean };

type LeafletLayer = { remove: () => void; addTo: (m: unknown) => LeafletLayer; bindPopup: (h: string) => LeafletLayer };
type Bounds = { contains: (ll: [number, number]) => boolean };
type LeafletMap = { setView: (c: [number, number], z: number) => void; remove: () => void; getBounds: () => Bounds; on: (ev: string, fn: () => void) => void };
type L = {
  map: (el: HTMLElement, o: Record<string, unknown>) => LeafletMap;
  tileLayer: (u: string, o: Record<string, unknown>) => LeafletLayer;
  circleMarker: (c: [number, number], o: Record<string, unknown>) => LeafletLayer;
};

function loadLeaflet(): Promise<L> {
  const w = window as unknown as { L?: L };
  if (w.L) return Promise.resolve(w.L);
  return new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    s.onload = () => resolve((window as unknown as { L: L }).L);
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export default function MapView({ pins, cats }: { pins: Pin[]; cats: { slug: string; label: string; icon: string; bg: string; fg: string }[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layers = useRef<LeafletLayer[]>([]);
  const lib = useRef<L | null>(null);
  const [cat, setCat] = useState('');
  const [query, setQuery] = useState('');
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState(false);
  const [me, setMe] = useState<[number, number] | null>(null);
  const [radius, setRadius] = useState(10);
  const [inView, setInView] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    loadLeaflet()
      .then((L) => {
        if (!alive || !el.current) return;
        lib.current = L;
        map.current = L.map(el.current, { zoomControl: true, attributionControl: true });
        map.current.setView([18.22, -66.45], 9);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map.current);
        const sync = () => {
          const b = map.current?.getBounds();
          if (b) setInView(pins.filter((p) => b.contains([p.lat, p.lng])).map((p) => p.id));
        };
        map.current.on('moveend', sync);
        sync();
        setReady(true);
      })
      .catch(() => setErr(true));
    return () => {
      alive = false;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const L = lib.current;
    if (!ready || !L || !map.current) return;
    layers.current.forEach((l) => l.remove());
    const selected = pins.filter((p) => (!cat || p.cat === cat) && (!query.trim() || `${p.name} ${p.type} ${p.town}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) && (!me || km(me,[p.lat,p.lng]) <= radius));
    layers.current = groupPins(selected).map(group => {
      const p=group[0];
      const rows=group.map(p=>`<div style="padding:6px 0;border-bottom:1px solid #ddd"><b>${esc(p.name)}</b><br/>${esc(p.type)} · ${esc(p.town)}${p.approximate ? '<br/><small>Ubicación aproximada: centro del pueblo</small>' : ''}<br/><a href="/negocio/${encodeURIComponent(p.id)}">Ver negocio →</a></div>`).join('');
      const popup=group.length>1?`<b>${group.length} fichas en este punto</b><div style="max-height:220px;overflow:auto">${rows}</div>`:rows;
      return L.circleMarker([p.lat,p.lng],{radius:group.length>1?12:8,color:'#fff',weight:2,fillColor:group.length>1?'#222':p.color,fillOpacity:group.every(x=>x.approximate)?0.55:0.95})
        .addTo(map.current).bindPopup(popup);
    });
    if(me) layers.current.push(L.circleMarker(me,{radius:7,color:'#fff',weight:3,fillColor:'#1d72f2',fillOpacity:1}).addTo(map.current));
  }, [ready, cat, query, pins, me, radius]);

  function locate() {
    navigator.geolocation?.getCurrentPosition((pos) => {
      const p: [number, number] = [pos.coords.latitude, pos.coords.longitude];
      setMe(p);
      map.current?.setView(p, 12);
    });
  }

  const km = (a: [number, number], b: [number, number]) => {
    const R = 6371;
    const dLat = ((b[0] - a[0]) * Math.PI) / 180;
    const dLng = ((b[1] - a[1]) * Math.PI) / 180;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  };
  const visible = pins.filter((p) => (!cat || p.cat === cat) && (!query.trim() || `${p.name} ${p.type} ${p.town}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())));
  const results = me
    ? visible
        .map((p) => ({ p, d: km(me, [p.lat, p.lng]) }))
        .filter((x) => x.d <= radius)
        .sort((a, b) => a.d - b.d)
    : visible.filter((p) => inView.includes(p.id)).map((p) => ({ p, d: -1 }));

  return (
    <>
      <div className="map-cats" role="tablist" aria-label="Categorías en el mapa">
        <button type="button" className={`map-cat${!cat ? ' on' : ''}`} onClick={() => setCat('')} aria-pressed={!cat}>
          <span style={{ background: '#000', color: '#fff' }}>
            <CatIcon name="grid" size={24} />
          </span>
          <small>Todo</small>
        </button>
        {cats.map((c) => (
          <button key={c.slug} type="button" className={`map-cat${cat === c.slug ? ' on' : ''}`} onClick={() => setCat(cat === c.slug ? '' : c.slug)} aria-pressed={cat === c.slug}>
            <span style={{ background: c.bg, color: c.fg }}>
              <CatIcon name={c.icon} size={24} />
            </span>
            <small>{c.label}</small>
          </button>
        ))}
      </div>
      <div className="map-explorer">
        <div className="map-canvas-column">
          <label className="map-search">
            <span aria-hidden="true">⌕</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar negocio, categoría o pueblo" aria-label="Buscar en el mapa" />
            {query && <button type="button" onClick={() => setQuery('')} aria-label="Borrar búsqueda">×</button>}
          </label>
          <div ref={el} className="map-box" />
          {err && <div className="info">No se pudo cargar el mapa. Revisa tu conexión.</div>}
          <div className="map-controls">
            <button className="cta navy" style={{ height: 46, fontSize: 14 }} onClick={locate}>
              📍 Cerca de mí
            </button>
            {me && (
              <select className="pill-btn" value={radius} onChange={(e) => setRadius(Number(e.target.value))} aria-label="Radio" style={{ height: 46 }}>
                {[2, 5, 10, 25, 50].map((r) => <option key={r} value={r}>{r} km</option>)}
              </select>
            )}
            <span className="map-hint">{me ? `Negocios dentro de ${radius} km` : 'Mueve el mapa para explorar esta zona'}</span>
          </div>
        </div>
        <aside className="map-results-panel">
          <div className="section-title">
            <div><h2 style={{ fontSize: 16 }}>{me ? `A ${radius} km de ti` : 'En esta zona del mapa'}</h2><span className="sub">Toca un negocio para ver su perfil</span></div>
            <span className="map-result-count">{results.length}</span>
          </div>
          <div className="map-results-list">
            {results.slice(0, 40).map(({ p, d }) => (
              <a key={p.id} href={`/negocio/${encodeURIComponent(p.id)}`} className="drow">
                <div className="top">
                  <span className="t">{p.name}</span>
                  {d >= 0 && <span className="m">{d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`}</span>}
                </div>
                <span className="m">{p.type} · {p.town}{p.approximate ? ' · ubicación aproximada' : ''}</span>
              </a>
            ))}
            {results.length === 0 && <div className="map-empty"><b>No encontramos negocios</b><span>Prueba con otro pueblo, búsqueda o categoría.</span></div>}
            {results.length > 40 && <p className="sub map-limit">Mostrando 40 resultados. Ajusta el mapa o usa los filtros para reducir la lista.</p>}
          </div>
        </aside>
      </div>
    </>
  );
}