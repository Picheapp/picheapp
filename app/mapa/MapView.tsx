'use client';

import CatIcon from '@/components/CatIcon';

import { useEffect, useRef, useState } from 'react';
import { agendaCategory, groupEventPins, matchesFilter, type EventPin } from './event-pins';
import { openState, type Week } from '@/lib/hours';

type BusinessPin = { id: string; name: string; type: string; town: string; lat: number; lng: number; cat: string; color: string; approximate?: boolean; week?: Week | null; kind: 'business'; href: string };
export type Pin = BusinessPin | EventPin;

type LeafletLayer = { remove: () => void; addTo: (m: unknown) => LeafletLayer; bindPopup: (h: string) => LeafletLayer };
type Bounds = { contains: (ll: [number, number]) => boolean };
type LeafletMap = { setView: (c: [number, number], z: number) => void; remove: () => void; getBounds: () => Bounds; fitBounds: (points: [number, number][], options: { padding: [number, number]; maxZoom: number }) => void; on: (ev: string, fn: () => void) => void };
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
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState(false);
  const [me, setMe] = useState<[number, number] | null>(null);
  const [radius, setRadius] = useState(10);
  const [inView, setInView] = useState<string[]>([]);
  const [openNow, setOpenNow] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  const isOpen = (p: Pin) => Boolean(p.kind === 'business' && p.week && openState(p.week, new Date())?.open);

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
    layers.current = groupEventPins(pins.filter((p) => matchesFilter(p, cat, openNow, isOpen)))
      .map((group) => {
        const p = group[0];
        let popup: string;
        if (p.kind === 'event') {
          const title = group.length > 1 ? `${group.length} eventos · ${esc(p.town)}` : esc(p.town);
          const items = group.map((item) => item.kind === 'event'
            ? `<li><a href="${esc(item.href)}">${esc(item.name)}</a><br/><small>${esc(item.when)} · ${esc(item.venue)}</small></li>` : '').join('');
          popup = `<b>${title}</b><br/><small>Ubicación aproximada: centro del pueblo</small><ul style="padding-left:16px;max-height:170px;overflow:auto">${items}</ul>`;
        } else {
          popup = `<b>${esc(p.name)}</b><br/>${esc(p.type)} · ${esc(p.town)}${p.approximate ? '<br/><small>Ubicación aproximada: centro del pueblo</small>' : ''}<br/><a href="${esc(p.href)}">Ver negocio →</a>`;
        }
        return L.circleMarker([p.lat, p.lng], { radius: group.length > 1 ? 11 : 8, color: '#fff', weight: 2, fillColor: p.color, fillOpacity: 0.95 })
          .addTo(map.current)
          .bindPopup(popup);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, cat, pins, openNow, tick]);

  useEffect(() => {
    // In the all-island view, selecting Events should bring even the outer towns into view.
    if (!ready || me || cat !== agendaCategory) return;
    const eventPoints = pins.filter(p => p.kind === 'event').map((p): [number, number] => [p.lat, p.lng]);
    if (eventPoints.length) map.current?.fitBounds(eventPoints, { padding: [24, 24], maxZoom: 10 });
  }, [ready, cat, pins, me]);

  function locate() {
    navigator.geolocation?.getCurrentPosition((pos) => {
      const p: [number, number] = [pos.coords.latitude, pos.coords.longitude];
      setMe(p);
      map.current?.setView(p, 12);
    });
  }

  // Desde "Cerca de mí" en el inicio: centrar sin activar filtros.
  const auto = useRef(false);
  useEffect(() => {
    if (!ready || auto.current) return;
    if (new URLSearchParams(window.location.search).get('cerca') !== '1') return;
    auto.current = true;
    locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const km = (a: [number, number], b: [number, number]) => {
    const R = 6371;
    const dLat = ((b[0] - a[0]) * Math.PI) / 180;
    const dLng = ((b[1] - a[1]) * Math.PI) / 180;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  };
  const visible = pins.filter((p) => matchesFilter(p, cat, openNow, isOpen));
  const results = me
    ? visible
        .map((p) => ({ p, d: km(me, [p.lat, p.lng]) }))
        .filter((x) => x.d <= radius)
        .sort((a, b) => a.d - b.d)
    : visible.filter((p) => err || inView.includes(p.id)).map((p) => ({ p, d: -1 }));
  const eventCount = results.filter(({ p }) => p.kind === 'event').length;
  const businessCount = results.length - eventCount;
  let businessShown = 0;
  const shown = results.filter(({ p }) => p.kind === 'event' || ++businessShown <= 40);
  const hasEvents = pins.some((p) => p.kind === 'event');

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
      <div ref={el} className="map-box" />
      {err && <div className="info">No se pudo cargar el mapa. Revisa tu conexión.</div>}
      <div className="row gap-8">
        <button className="cta navy" style={{ height: 46, fontSize: 14 }} onClick={locate}>
          📍 Cerca de mí
        </button>
        <button type="button" className={openNow ? 'cta' : 'cta navy'} style={{ height: 46, fontSize: 14, background: openNow ? '#1E6B3E' : undefined }} onClick={() => setOpenNow(!openNow)} aria-pressed={openNow} title={hasEvents ? 'Solo filtra los negocios. Los eventos siguen visibles.' : undefined}>
          {openNow ? '🟢 Abierto ahora' : '🕒 Abierto ahora'}
        </button>
        {me && (
          <select className="pill-btn" value={radius} onChange={(e) => setRadius(Number(e.target.value))} aria-label="Radio" style={{ height: 46 }}>
            {[2, 5, 10, 25, 50].map((r) => (
              <option key={r} value={r}>
                {r} km
              </option>
            ))}
          </select>
        )}
      </div>
      {openNow && hasEvents && <p className="sub">«Abierto ahora» solo filtra negocios. Los eventos siguen visibles.</p>}
      <div className="section-title">
        <h2 style={{ fontSize: 16 }}>{me ? `A ${radius} km de ti` : err ? 'Resultados disponibles' : 'En esta zona del mapa'}</h2>
        <span className="sub">{businessCount} {businessCount === 1 ? 'negocio' : 'negocios'}{eventCount ? ` · ${eventCount} ${eventCount === 1 ? 'evento' : 'eventos'}` : ''}</span>
      </div>
      {ready && results.length === 0 && (
        <p className="sub" role="status">
          {openNow && !hasEvents
            ? 'No hay negocios con horario abierto en esta zona. Desactiva «Abierto ahora» para ver todos.'
            : 'No hay resultados en esta zona con los filtros actuales.'}
        </p>
      )}
      <div className="list">
        {shown.map(({ p, d }) => (
          <a key={p.id} href={p.href} className="drow">
            <div className="top">
              <span className="t">{p.name}</span>
              {d >= 0 && <span className="m">{p.kind === 'event' ? '≈ ' : ''}{d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1)} km`}</span>}
            </div>
            <span className="m">
              {p.type} · {p.town}
              {p.kind === 'event' && ` · ${p.when} · ${p.venue} · Ubicación aproximada por pueblo`}
            </span>
          </a>
        ))}
      </div>
    </>
  );
}
