"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./importer.module.css";

export type ImportPin = { id: string; nombre: string; lat: number; lng: number };
type MapHandle = { setView(p: [number, number], z: number): void; fitBounds(p: [number, number][], o: object): void; remove(): void };
type Layer = { addTo(map: MapHandle): Layer; bindPopup(el: HTMLElement): Layer };
type Leaflet = {
  map(el: HTMLElement, o: object): MapHandle;
  tileLayer(url: string, o: object): Layer;
  circleMarker(p: [number, number], o: object): Layer;
};
type Browser = Window & { L?: Leaflet };
let loading: Promise<Leaflet> | undefined;
function leaflet() {
  if (!document.querySelector('link[href*="/leaflet@1.9.4/dist/leaflet.css"]')) {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.crossOrigin = "anonymous";
    css.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
    css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.append(css);
  }
  const w = window as Browser;
  if (w.L) return Promise.resolve(w.L);
  if (!loading) loading = new Promise<Leaflet>((resolve, reject) => {
    const script = document.createElement("script");
    script.crossOrigin = "anonymous";
    script.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    const timer = window.setTimeout(() => { script.remove(); reject(new Error("Mapa no disponible")); }, 10_000);
    script.onload = () => {
      window.clearTimeout(timer);
      w.L ? resolve(w.L) : reject(new Error("Mapa no disponible"));
    };
    script.onerror = () => { window.clearTimeout(timer); script.remove(); reject(new Error("Mapa no disponible")); };
    document.head.append(script);
  }).catch((e) => { loading = undefined; throw e; });
  return loading;
}

export default function ImporterMiniMap({ pins, total, loadingQueue }: { pins: ImportPin[]; total: number; loadingQueue?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!pins.length) return;
    let active = true;
    let map: MapHandle | undefined;
    setFailed(false);
    leaflet().then((L) => {
      if (!active || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false, zoomControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      const coords: [number, number][] = [];
      for (const p of pins) {
        const point: [number, number] = [p.lat, p.lng];
        coords.push(point);
        const label = document.createElement("strong");
        label.textContent = p.nombre;
        L.circleMarker(point, { radius: 7, color: "#fff", weight: 2, fillColor: "#d7193a", fillOpacity: 1 })
          .addTo(map).bindPopup(label);
      }
      if (coords.length === 1) map.setView(coords[0], 14);
      else map.fitBounds(coords, { padding: [24, 24], maxZoom: 14 });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; map?.remove(); };
  }, [pins]);
  return <section className={styles.panel} aria-labelledby="import-map-title">
    <div className={styles.panelHead}><div><p className={styles.eyebrow}>Cobertura</p><h2 id="import-map-title">Mapa de importación</h2></div><span className={styles.pill}>{pins.length} en mapa</span></div>
    <div className={styles.mapShell}>
      <div ref={el} className={styles.map} aria-label="Mapa interactivo de las ubicaciones disponibles" hidden={!pins.length || failed} />
      {(!pins.length || failed) && <div className={styles.mapEmpty}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>
        <strong>{failed ? "El mapa no cargó" : loadingQueue ? "Cargando ubicaciones…" : "Sin puntos para mostrar"}</strong>
        <span>{failed ? "Puedes abrir las coordenadas desde la lista." : "Aquí solo salen fichas con coordenadas de una fuente no atribuida a Google."}</span>
      </div>}
    </div>
    <p className={styles.note}>{loadingQueue ? "Consultando las fichas…" : `${total - pins.length} sin punto confirmado · No se usan ubicaciones aproximadas.`}</p>
    {pins.length > 0 && <details className={styles.points}><summary>Ver ubicaciones de la lista</summary><ul>{pins.map((p) => <li key={p.id}><a target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=16/${p.lat}/${p.lng}`}>{p.nombre}</a></li>)}</ul></details>}
  </section>;
}
