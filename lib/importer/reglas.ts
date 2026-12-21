import type { Negocio } from '../buscador/tipos';

export function urlOficial(value: unknown): URL | null {
  if (typeof value !== 'string' || value.length > 700) return null;
  try {
    const u = new URL(value);
    const host = u.hostname.toLowerCase().replace(/\.$/, '');
    if (u.protocol !== 'https:' || u.username || u.password || u.port ||
        !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) ||
        /(^|\.)(localhost|local|internal|google\.(?:com\.)?[a-z]{2,}|google\.co\.[a-z]{2}|googleapis\.com|googleusercontent\.com|goo\.gl|g\.co)$/.test(host)) return null;
    u.hash = '';
    return u;
  } catch { return null; }
}

export function descubrirGoogle(p: { id?: string; displayName?: { text?: string } }) {
  const id = typeof p.id === 'string' && /^[A-Za-z0-9_-]{1,350}$/.test(p.id) ? p.id : '';
  const nombre = typeof p.displayName?.text === 'string' ? p.displayName.text.trim().slice(0, 150) : '';
  return id && nombre ? { id, nombre, mapa: `https://www.google.com/maps/search/?api=1&query=negocio&query_place_id=${encodeURIComponent(id)}` } : null;
}

export function prepararDatos(input: Negocio): Negocio {
  const { texto_web: _texto, ...rest } = input;
  const out: Negocio = { ...rest };
  for (const k of input.solo_google ?? []) {
    if (k !== 'google_place_id') delete out[k as keyof Negocio];
  }
  delete out.google_maps_url;
  out.fotos = (input.fotos ?? []).filter((f) => f.fuente !== 'google_places' && f.puede_guardarse && urlOficial(f.url));
  out.fuentes = (input.fuentes ?? []).filter((s) => !s.startsWith('google_places:'));
  return out;
}

export function consultaGoogle(pueblo: string, categoria: string, especifica?: unknown) {
  const term = typeof especifica === 'string' ? especifica.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) : '';
  return `${term || categoria.replace(/-/g, ' ')} en ${pueblo}, Puerto Rico`;
}

export function clasificarUbicaciones<T extends { id: string }>(resultados: T[], existentes: string[] | null) {
  const presentes = existentes && new Set(existentes);
  const unicos = new Map<string, T>();
  for (const r of resultados) if (!unicos.has(r.id)) unicos.set(r.id, r);
  return [...unicos.values()].map((r) => ({ ...r, ya_en_pichea: presentes ? presentes.has(r.id) : null }));
}
