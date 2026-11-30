'use client';

import { useEffect, useRef, useState } from 'react';

export type Pin = { id: string; name: string; type: string; town: string; lat: number; lng: number; cat: string; color: string };

type LeafletLayer = { remove: () => void; addTo: (m: unknown) => LeafletLayer; bindPopup: (h: string) => LeafletLayer };
type LeafletMap = { setView: (c: [number, number], z: number) => void; remove: () => void };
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

export default function MapView({ pins, cats }: { pins: Pin[]; cats: { slug: string; label: string }[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layers = useRef<LeafletLayer[]>([]);
  const lib = useRef<L | null>(null);
  const [cat, setCat] = useState('');
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let alive = true;
    loadLeaflet()
      .then((L) => {
        if (!alive || !el.current) return;
        lib.current = L;
        map.current = L.map(el.current, { zoomControl: true, attributionControl: true });
        map.current.setView([18.22, -66.45], 9);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map.current);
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
    layers.current = pins
      .filter((p) => !cat || p.cat === cat)
      .map((p) =>
        L.circleMarker([p.lat, p.lng], { radius: 8, color: '#fff', weight: 2, fillColor: p.color, fillOpacity: 0.95 })
          .addTo(map.current)
          .bindPopup(`<b>${esc(p.name)}</b><br/>${esc(p.type)} · ${esc(p.town)}<br/><a href="/negocio/${encodeURIComponent(p.id)}">Ver negocio →</a>`),
      );
  }, [ready, cat, pins]);

  function locate() {
    navigator.geolocation?.getCurrentPosition((pos) => map.current?.setView([pos.coords.latitude, pos.coords.longitude], 12));
  }

  return (
    <>
      <div className="tabs">
        <button className={`pill-btn${!cat ? ' on' : ''}`} onClick={() => setCat('')}>
          Todo
        </button>
        {cats.map((c) => (
          <button key={c.slug} className={`pill-btn${cat === c.slug ? ' on' : ''}`} onClick={() => setCat(c.slug)}>
            {c.label}
          </button>
        ))}
      </div>
      <div ref={el} className="map-box" />
      {err && <div className="info">No se pudo cargar el mapa. Revisa tu conexión.</div>}
      <button className="cta navy" style={{ height: 46, fontSize: 14 }} onClick={locate}>
        📍 Cerca de mí
      </button>
    </>
  );
}
