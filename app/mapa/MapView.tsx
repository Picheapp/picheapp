'use client';

import { NEARBY_MESSAGES, requestNearbyPosition } from '@/lib/nearby-location';

import DirectoryCover from '@/components/DirectoryCover';
import CatIcon from '@/components/CatIcon';
import Icon from '@/components/Icon';

import { useEffect, useMemo, useRef, useState } from 'react';
import { agendaCategory, matchesFilter, type EventPin } from './event-pins';
import { openState, type Week } from '@/lib/hours';

import { clusterExpansionZoom, clusterPins, isPinInArea, mapDistanceText, mapPreviewPhoto, type MapArea } from './map-catalog';
import styles from './map-catalog.module.css';

type BusinessPin = { id: string; name: string; type: string; town: string; lat: number; lng: number; cat: string; color: string; approximate?: boolean; week?: Week | null; kind: 'business'; href: string; photo?: string | null; icon?: string };
export type Pin = BusinessPin | EventPin;
/** Fichas por página: la lista y el mapa enseñan las mismas. */
const PAGE = 100;

type LeafletLayer = { getElement?: () => Element | undefined; remove: () => void; addTo: (m: unknown) => LeafletLayer; on: (event: string, fn: () => void) => LeafletLayer; bindTooltip: (label: string, options: Record<string, unknown>) => LeafletLayer };
type Bounds = { getWest: () => number; getSouth: () => number; getEast: () => number; getNorth: () => number };
type LeafletMap = { setView: (c: [number, number], z: number) => void; remove: () => void; getBounds: () => Bounds; getZoom: () => number; fitBounds: (points: [number, number][], options: { padding: [number, number]; maxZoom: number }) => void; on: (ev: string, fn: () => void) => void };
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

function readArea(map: LeafletMap): MapArea {
  const b = map.getBounds();
  return { west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth() };
}

function km(a: [number, number], b: [number, number]) {
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const sin = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(sin));
}

export default function MapView({ pins: initialPins, nextCursor = null, cats, initialCategory = '' }: { pins: Pin[]; nextCursor?: string|null; initialCategory?: string; cats: { slug: string; label: string; icon: string; bg: string; fg: string }[] }) {
  const [loadedPins, setLoadedPins] = useState<Pin[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<'loading'|'done'|'failed'>(nextCursor === null ? 'done' : 'loading');
  const cursorRef = useRef<string|null>(nextCursor);
  const [retryCatalog, setRetryCatalog] = useState(0);
  const pins = useMemo(() => [...new Map([...initialPins, ...loadedPins].map(p => [p.id,p])).values()], [initialPins, loadedPins]);
  useEffect(() => {
    const controller = new AbortController();
    async function loadCatalog() {
      if (cursorRef.current === null) return;
      setCatalogStatus('loading');
      try {
        let cursor: string|null = cursorRef.current;
        while (cursor !== null && !controller.signal.aborted) {
          const response = await fetch('/api/mapa/catalogo?after='+encodeURIComponent(cursor), { signal: controller.signal });
          if (!response.ok) throw new Error('map catalog page unavailable');
          const data = await response.json() as { pins: Pin[]; next: string|null };
          if (!Array.isArray(data.pins) || (data.next !== null && typeof data.next !== 'string') || data.next === cursor) throw new Error('invalid catalog cursor');
          if (controller.signal.aborted) return;
          setLoadedPins(previous => [...previous, ...data.pins]);
          cursor = data.next;
          cursorRef.current = cursor;
        }
        if (!controller.signal.aborted) setCatalogStatus('done');
      } catch {
        if (!controller.signal.aborted) setCatalogStatus('failed');
      }
    }
    void loadCatalog();
    return () => controller.abort();
  }, [retryCatalog]);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layers = useRef<LeafletLayer[]>([]);
  const lib = useRef<L | null>(null);
  const manualArea = useRef(false);
  const preview = useRef<HTMLElement>(null);
  const focusPreview = useRef(false);
  const [cat, setCat] = useState(initialCategory);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState(false);
  const [devicePoint, setDevicePoint] = useState<[number, number] | null>(null);
  const lastFixAt = useRef(0);
  const [me, setMe] = useState<[number, number] | null>(null);
  const [radius, setRadius] = useState(10);
  const [area, setArea] = useState<MapArea | null>(null);
  const [view, setView] = useState<MapArea | null>(null);
  const [zoom, setZoom] = useState(9);
  const [selected, setSelected] = useState<string[]>([]);
  const [locating, setLocating] = useState(false);
  const locatingRef = useRef(false);
  const [locateMessage, setLocateMessage] = useState('');
  const [pageNo, setPageNo] = useState(1);
  const listTop = useRef<HTMLDivElement>(null);
  const [openNow, setOpenNow] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  const results = useMemo(() => {
    const now = new Date();
    // tick updates computed hours while the map is left open.
    void tick;
    const visible = pins.filter(p => matchesFilter(p, cat, openNow, hit => Boolean(hit.kind === 'business' && hit.week && openState(hit.week, now)?.open)));
    if (me) return visible.map(p => ({ p, d: km(me, [p.lat, p.lng]) })).filter(x => x.d <= radius).sort((a,b) => a.d - b.d);
    // Primero los eventos y las fichas con foto; el resto conserva su orden.
    const first = (p: Pin) => Number(p.kind === 'event' || Boolean(p.photo));
    return visible.filter(p => !area || err || isPinInArea(p, area)).sort((a,b) => first(b) - first(a)).map(p => ({ p, d: -1 }));
  }, [pins, cat, openNow, tick, me, radius, area, err]);
  const eventCount = results.filter(({ p }) => p.kind === 'event').length;
  const businessCount = results.length - eventCount;
  const pages = Math.max(1, Math.ceil(results.length / PAGE));
  const pageAt = Math.min(pageNo, pages);
  const shown = useMemo(() => results.slice((pageAt - 1) * PAGE, pageAt * PAGE), [results, pageAt]);
  const goTo = (n: number) => { setPageNo(n); setSelected([]); listTop.current?.scrollIntoView({ block: 'start' }); };
  const pager = (label: string) => pages > 1 ? <nav className="pager" aria-label={label}>
    {pageAt > 1 ? <button type="button" className="pill-btn" onClick={() => goTo(pageAt - 1)}>← Anterior</button> : <span />}
    <span className="sub">{pageAt} / {pages}</span>
    {pageAt < pages ? <button type="button" className="pill-btn" onClick={() => goTo(pageAt + 1)}>Siguiente →</button> : <span />}
  </nav> : null;
  const hasEvents = pins.some(p => p.kind === 'event');
  const cards = selected.flatMap(id => {
    const hit = shown.find(x => x.p.id === id);
    return hit ? [hit.p] : [];
  });
  useEffect(() => {
    const panel = preview.current;
    if (!cards.length || !panel) return;
    if (focusPreview.current) {
      focusPreview.current = false;
      panel.focus({preventScroll:true});
    }
    const bounds=panel.getBoundingClientRect();
    const bottomInset=window.innerWidth < 1024 ? 76 : 12;
    if(bounds.bottom > window.innerHeight-bottomInset || bounds.top<76) {
      panel.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  },[cards.length, selected]);
  const pendingArea = Boolean(view && (!area || Object.keys(view).some(k => Math.abs(view[k as keyof MapArea] - area[k as keyof MapArea]) > 0.0001)));

  function selectArea() {
    const current = map.current;
    if (!current) return;
    manualArea.current = true;
    setMe(null);
    setArea(readArea(current));
    setSelected([]);
    setPageNo(1);
    setLocateMessage('');
  }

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
          const current = map.current;
          if (current) { setView(readArea(current)); setZoom(current.getZoom()); }
        };
        map.current.on('moveend', sync);
        sync();
        setArea(readArea(map.current));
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
    const current = map.current;
    if (!ready || !L || !current) return;
    layers.current.forEach(l => l.remove());
    layers.current = clusterPins(shown.map(({ p }) => p), zoom).map(group => {
      const first = group[0];
      const many = group.length > 1;
      const point: [number, number] = many
        ? [group.reduce((n,p) => n + p.lat, 0) / group.length, group.reduce((n,p) => n + p.lng, 0) / group.length]
        : [first.lat, first.lng];
      const activate = (keyboard = false) => {
        focusPreview.current = keyboard;
        setSelected(group.map(p => p.id));
        const next = clusterExpansionZoom(group, current.getZoom());
        if (next !== null) current.setView(point,next);
      };
      const layer = L.circleMarker(point, { radius: many ? 17 : 9, color: '#fff', weight: 2, fillColor: many ? '#243755' : first.color, fillOpacity: 0.94, bubblingMouseEvents:false })
        .addTo(current).on('click', () => activate());
      const target = layer.getElement?.();
      target?.setAttribute('tabindex','0');
      target?.setAttribute('role','button');
      target?.setAttribute('aria-label', many ? `Ver ${group.length} lugares` : `Ver ${first.name}`);
      target?.addEventListener('keydown',event=>{
        const key=(event as KeyboardEvent).key;
        if(key==='Enter'||key===' '){event.preventDefault();event.stopPropagation();activate(true);}
      });
      return many ? layer.bindTooltip(String(group.length), { permanent: true, direction: 'center', className: styles.clusterLabel, opacity: 1 }) : layer;
    });
  }, [ready, shown, zoom]);

  useEffect(() => {
    // In the all-island view, selecting Events should bring even the outer towns into view.
    if (!ready || me || manualArea.current || cat !== agendaCategory) return;
    const eventPoints = pins.filter(p => p.kind === 'event').map((p): [number, number] => [p.lat, p.lng]);
    if (eventPoints.length && map.current) {
      map.current.fitBounds(eventPoints, { padding: [24, 24], maxZoom: 10 });
      setArea(readArea(map.current));
    }
  }, [ready, cat, pins, me]);

  useEffect(() => {
    const L = lib.current;
    const current = map.current;
    if (!ready || !L || !current || !devicePoint) return;
    const layer = L.circleMarker(devicePoint, {
      radius: 8, color: '#fff', weight: 3, fillColor: '#1765ee', fillOpacity: 1,
      interactive: false, bubblingMouseEvents: false, pane: 'markerPane',
    }).addTo(current);
    layer.getElement?.()?.setAttribute('data-map-user-position', 'true');
    layer.bindTooltip('Estás aquí', { permanent: true, direction: 'right', offset: [10, 0], className: styles.locationLabel });
    return () => layer.remove();
  }, [ready, devicePoint]);

  function centerNearby(point: [number, number]) {
    setMe(point);
    setSelected([]);
    setPageNo(1);
    setLocateMessage('');
    const current = map.current;
    if (current) current.setView(point, Math.max(current.getZoom(), 12));
  }

  async function locate() {
    if (locatingRef.current) return;
    locatingRef.current = true;
    setLocating(true);
    setLocateMessage('');
    const result = await requestNearbyPosition(navigator.geolocation);
    locatingRef.current = false;
    setLocating(false);
    if (result.error) {
      setLocateMessage(NEARBY_MESSAGES[result.error]);
      return;
    }
    setDevicePoint(result.point);
    lastFixAt.current = Date.now();
    centerNearby(result.point);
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

  return (
    <>
      <div className="map-cats" role="group" aria-label="Categorías en el mapa">
        <button type="button" className={`map-cat${!cat ? ' on' : ''}`} onClick={() => { setCat(''); setSelected([]); setPageNo(1); }} aria-pressed={!cat}>
          <span style={{ background: '#000', color: '#fff' }}>
            <CatIcon name="grid" size={24} />
          </span>
          <small>Todo</small>
        </button>
        {cats.map((c) => (
          <button key={c.slug} type="button" className={`map-cat${cat === c.slug ? ' on' : ''}`} onClick={() => { setCat(cat === c.slug ? '' : c.slug); setSelected([]); setPageNo(1); }} aria-pressed={cat === c.slug}>
            <span style={{ background: c.bg, color: c.fg }}>
              <CatIcon name={c.icon} size={24} />
            </span>
            <small>{c.label}</small>
          </button>
        ))}
      </div>
      <div className={styles.viewport}>
        <div ref={el} className="map-box" aria-label="Mapa interactivo de Puerto Rico" />
        {ready && <button type="button" className={styles.areaSearch} onClick={selectArea}>
          Buscar en esta zona{pendingArea && <span aria-hidden="true"> •</span>}
        </button>}
        {ready && <button type="button" className={styles.recenter} disabled={locating}
          aria-label="Volver a mi ubicación" title="Volver a mi ubicación"
          onClick={() => {
            if (devicePoint && Date.now() - lastFixAt.current < 60_000) centerNearby(devicePoint);
            else void locate();
          }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
            <path d="M12 2v3m0 14v3M2 12h3m14 0h3" strokeLinecap="round" />
          </svg>
        </button>}
        {cards.length > 0 && <aside ref={preview} tabIndex={-1} className={styles.selection}
          aria-label="Vista previa del mapa" onKeyDown={event=>{
            if(event.key==='Escape'){setSelected([]);el.current?.focus({preventScroll:true});}
          }}>
          <div className={styles.previewHeader}>
            <strong>{cards.length > 1 ? `${cards.length} lugares en este grupo` : 'Vista previa'}</strong>
            <button type="button" className={styles.close} aria-label="Cerrar vista previa" onClick={() => {setSelected([]);el.current?.focus({preventScroll:true});}}>
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <ul>{cards.slice(0, 80).map(p => <li key={p.id}><PreviewCard pin={p} /></li>)}</ul>{cards.length > 80 && <p className="sub">Acércate al mapa para explorar más lugares del grupo.</p>}
        </aside>}
      </div>
      {catalogStatus === 'loading' && <p className="sub" role="status">Cargando más lugares del directorio… {pins.filter(p => p.kind === 'business').length.toLocaleString('es-PR')} disponibles.</p>}
      {catalogStatus === 'failed' && <p className="sub" role="status">Se cargó una parte del directorio. <button type="button" className="pill-btn" onClick={() => setRetryCatalog(n => n + 1)}>Reintentar</button></p>}
      {err && <div className="info">No se pudo cargar el mapa. Revisa tu conexión.</div>}
      <div className="row gap-8">
        <button className="cta navy" style={{ height: 46, fontSize: 14 }} onClick={locate} disabled={locating || !ready}>
          {locating ? 'Buscando ubicación…' : '📍 Cerca de mí'}
        </button>
        <button type="button" className={openNow ? 'cta' : 'cta navy'} style={{ height: 46, fontSize: 14, background: openNow ? '#1E6B3E' : undefined }} onClick={() => { setOpenNow(!openNow); setPageNo(1); setSelected([]); }} aria-pressed={openNow} title={hasEvents ? 'Solo filtra los negocios. Los eventos siguen visibles.' : undefined}>
          {openNow ? '🟢 Abierto ahora' : '🕒 Abierto ahora'}
        </button>
        {me && (
          <select className="pill-btn" value={radius} onChange={(e) => { setRadius(Number(e.target.value)); setPageNo(1); setSelected([]); }} aria-label="Radio" style={{ height: 46 }}>
            {[2, 5, 10, 25, 50].map((r) => (
              <option key={r} value={r}>
                {r} km
              </option>
            ))}
          </select>
        )}
      </div>
      {locateMessage && <p className="sub" role="status">{locateMessage}</p>}
      {me && results.some(({ p }) => p.approximate) && <p className="sub">Los puntos aproximados se incluyen por centro del pueblo, sin distancia exacta.</p>}
      {openNow && hasEvents && <p className="sub">«Abierto ahora» solo filtra negocios. Los eventos siguen visibles.</p>}
      {pager('Páginas del mapa, arriba')}
      <div className="section-title" ref={listTop} style={{ scrollMarginTop: 84 }}>
        <h2 style={{ fontSize: 16 }}>{me ? `A ${radius} km de ti` : err ? 'Resultados disponibles' : 'En esta zona del mapa'}</h2>
        <span className="sub">{businessCount} {businessCount === 1 ? 'negocio' : 'negocios'}{eventCount ? ` · ${eventCount} ${eventCount === 1 ? 'evento' : 'eventos'}` : ''}</span>
      </div>
      {pages > 1 && <p className="sub" role="status">Página {pageAt} de {pages}: el mapa y la lista enseñan {shown.length} fichas a la vez.</p>}
      {ready && catalogStatus !== 'loading' && results.length === 0 && (
        <p className="sub" role="status">
          {openNow && !hasEvents
            ? 'No hay negocios con horario abierto en esta zona. Desactiva «Abierto ahora» para ver todos.'
            : 'No hay resultados en esta zona con los filtros actuales.'}
        </p>
      )}
      <div className="list">
        {shown.map(({ p, d }) => {
          const distance = mapDistanceText(d, p.approximate);
          return <article key={p.id} className={'drow ' + styles.result}>
            <MapCardMedia pin={p} variant="result" />
            <div className={styles.resultBody}>
              <div className="top">
                <a href={p.href} className="t">{p.name}</a>
                {distance && <span className="m">{distance}</span>}
              </div>
              <span className="m">
                {p.type} · {p.town}
                {p.kind === 'event' && ' · ' + p.when + ' · ' + p.venue}
                {p.approximate && ' · Ubicación aproximada por pueblo'}
              </span>
              {ready && <button type="button" className="pill-btn" aria-label={'Ver en mapa: ' + p.name} onClick={() => {
                setSelected([p.id]);
                const current = map.current;
                if (current) current.setView([p.lat, p.lng], Math.max(current.getZoom(), 13));
              }}>Ver en mapa</button>}
            </div>
          </article>;
        })}
      </div>
      {pager('Páginas del mapa')}
    </>
  );
}

function PreviewCard({pin:p}:{pin:Pin}) {
  return <a className={styles.previewCard} href={p.href} aria-label={(p.kind==='event'?'Ver evento: ':'Ver negocio: ')+p.name}>
    <MapCardMedia pin={p} variant="preview" />
    <span className={styles.previewBody}>
      <small className={styles.previewType}>{p.type}{p.town && ` · ${p.town}`}</small>
      <b>{p.name}</b>
      {p.kind==='event' && <small>{p.when}{p.venue && ` · ${p.venue}`}</small>}
      {p.approximate && <small className={styles.approximate}>Ubicación aproximada</small>}
    </span>
    <Icon name="chevron" size={16}/>
  </a>;
}

function MapCardMedia({pin:p,variant}:{pin:Pin;variant:'result'|'preview'}) {
  const [broken,setBroken]=useState<string|null>(null);
  const cover=mapPreviewPhoto(p.photo);
  const photo=cover && broken!==cover ? cover : null;
  return <span className={variant==='result' ? styles.resultMedia : styles.previewMedia} aria-hidden="true">
    {photo ? <img src={photo} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setBroken(photo)}/>
      : p.kind==='event' ? <CatIcon name="ticket" size={variant==='result'?32:28}/> : <DirectoryCover name={p.name} type={p.type} category={p.cat} compact />}
  </span>;
}
