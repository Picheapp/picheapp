'use client';

import { useEffect } from 'react';
import { AcquisitionCapture } from './DemandCapture';

/** Identificador anónimo del navegador (para contar visitantes únicos). No guarda datos personales. */
export function visitorId(): string {
  try {
    let v = localStorage.getItem('pichea:vid');
    if (!v) {
      v = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('pichea:vid', v);
    }
    return v;
  } catch {
    return '';
  }
}

function send(body: Record<string, unknown>) {
  const data = JSON.stringify({ ...body, v: visitorId() });
  try {
    if (navigator.sendBeacon?.('/api/hit', new Blob([data], { type: 'application/json' }))) return;
  } catch {
    /* sigue con fetch */
  }
  fetch('/api/hit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: data, keepalive: true }).catch(() => {});
}

function once(key: string) {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
  } catch {
    /* sin sessionStorage: cuenta igual */
  }
  return true;
}

/** Qué tipo de toque es un enlace o botón del perfil del negocio. */
function classify(el: Element, web: string | null): string | null {
  const a = el.closest('a,button') as HTMLAnchorElement | HTMLButtonElement | null;
  if (!a) return null;
  const forced = a.getAttribute('data-track');
  if (forced) return forced;
  if (a instanceof HTMLButtonElement) {
    const f = a.form;
    if (f && f.querySelector('input[name="kind"][value="listing"]')) return 'message';
    return null;
  }
  const href = a.getAttribute('href') || '';
  if (href.startsWith('tel:')) return 'call';
  if (/wa\.me\/|api\.whatsapp\.com/i.test(href)) return 'whatsapp';
  if (/google\.[a-z.]+\/maps|maps\.google|maps\.apple|waze\.com/i.test(href)) return 'directions';
  if (/instagram\.com|facebook\.com|tiktok\.com|fb\.com/i.test(href)) return 'social';
  if (/google\.[a-z.]+\/(search|place)|g\.page|business\.google|goo\.gl\/maps/i.test(href)) return 'google';
  if (href === '#reservar') return 'booking';
  if (web && href === web) return 'web';
  return null;
}

/** Cuenta la visita al perfil del negocio y los toques a llamar, WhatsApp, cómo llegar, web y redes. */
export default function Hit({ id, town, web = null }: { id: string; town?: string | null; web?: string | null }) {
  useEffect(() => {
    if (once(`pichea:hit:${id}`)) send({ id, kind: 'view', town: town || null });
    const onClick = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      const kind = t ? classify(t, web) : null;
      if (kind && once(`pichea:act:${id}:${kind}:${Math.floor(Date.now() / 60000)}`)) send({ id, kind });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [id, town, web]);
  return null;
}

/** Negocios que salieron en una búsqueda (para "con qué palabras te encontraron"). */
export function SearchHit({ q, town, ids }: { q: string; town?: string | null; ids: string[] }) {
  const key = ids.slice(0, 24).join(',');
  useEffect(() => {
    if (!q) return;
    if (once(`pichea:q:${q}:${town || ''}`)) send({ kind: 'search', q, town: town || null, ids: key ? key.split(',') : [] });
  }, [q, town, key]);
  return null;
}

/** Una visita al sitio por sesión (crecimiento y usuarios que regresan, solo para el admin). */
export function VisitHit() {
  useEffect(() => {
    if (once('pichea:visit')) send({ kind: 'visit' });
  }, []);
  return <AcquisitionCapture />;
}

export function trackClick(id: string, kind = 'click') {
  send({ id, kind });
}
