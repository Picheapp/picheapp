'use client';

import { useEffect, useRef } from 'react';

export type MapPin = { id: string; name: string; sub: string; lat: number; lng: number; color: string; approximate?: boolean; price?: string | null };

type Layer = { remove: () => void; addTo: (m: unknown) => Layer; bindPopup: (h: string) => Layer; bindTooltip: (h: string, o: Record<string, unknown>) => Layer };
type LMap = { setView: (c: [number, number], z: number) => void; fitBounds: (b: [number, number][], o?: Record<string, unknown>) => void; remove: () => void };
type Leaflet = {
  map: (el: HTMLElement, o: Record<string, unknown>) => LMap;
  tileLayer: (u: string, o: Record<string, unknown>) => Layer;
  circleMarker: (c: [number, number], o: Record<string, unknown>) => Layer;
};

function loadLeaflet(): Promise<Leaflet> {
  const w = window as unknown as { L?: Leaflet };
  if (w.L) return Promise.resolve(w.L);
  return new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    s.onload = () => resolve((window as unknown as { L: Leaflet }).L);
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Mapa al lado de la lista (solo en computadora). Se carga cuando se ve en pantalla. */
export default function ResultsMap({ pins, me }: { pins: MapPin[]; me?: [number, number] | null }) {
  const el = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(pins);

  useEffect(() => {
    if (!el.current || !window.matchMedia('(min-width: 1024px)').matches || document.documentElement.classList.contains('app-mode')) return;
    let m: LMap | null = null;
    let alive = true;
    loadLeaflet()
      .then((L) => {
        if (!alive || !el.current) return;
        m = L.map(el.current, { zoomControl: true, attributionControl: true });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m);
        for (const p of pins) {
          const marker = L.circleMarker([p.lat, p.lng], { radius: 8, color: '#fff', weight: 2, fillColor: p.color, fillOpacity: 0.95 })
            .addTo(m)
            .bindPopup(`<b>${esc(p.name)}</b><br/>${esc(p.sub)}${p.price ? `<br/>${esc(p.price)}` : ''}${p.approximate ? '<br/><small>Ubicación aproximada: centro del pueblo</small>' : ''}<br/><a href="/negocio/${encodeURIComponent(p.id)}">Ver ficha →</a>`);
          if (p.price) marker.bindTooltip(esc(p.price), { permanent: true, direction: 'top', offset: [0, -5], opacity: 1 });
        }
        if (me) L.circleMarker(me, { radius: 7, color: '#fff', weight: 3, fillColor: '#1d72f2', fillOpacity: 1 }).addTo(m);
        const pts: [number, number][] = pins.map((p) => [p.lat, p.lng]);
        if (me) pts.push(me);
        if (pts.length > 1) m.fitBounds(pts, { padding: [30, 30], maxZoom: 14 });
        else m.setView(pts[0] || [18.22, -66.45], pts.length ? 13 : 9);
      })
      .catch(() => {});
    return () => {
      alive = false;
      m?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, me?.[0], me?.[1]]);

  return <div ref={el} className="results-map-box" aria-label="Mapa de resultados" />;
}
