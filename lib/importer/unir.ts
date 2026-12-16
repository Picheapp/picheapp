import { slugify, type Negocio } from "@/lib/buscador/tipos";

const nombreBase = (n: string) =>
  slugify(n).replace(/-/g, " ").replace(/\b(restaurant|restaurante|bar|cafe|the|el|la|los|las|pr|inc|llc)\b/g, "").replace(/\s+/g, " ").trim();

function distanciaM(a: Negocio, b: Negocio): number {
  if (a.latitud == null || a.longitud == null || b.latitud == null || b.longitud == null) return Infinity;
  const dy = (a.latitud - b.latitud) * 111320;
  const dx = (a.longitud - b.longitud) * 111320 * Math.cos((a.latitud * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

export function mismo(a: Negocio, b: Negocio): boolean {
  if (a.google_place_id && a.google_place_id === b.google_place_id) return true;
  if (a.telefono && a.telefono === b.telefono) return true;
  return nombreBase(a.nombre) === nombreBase(b.nombre) && distanciaM(a, b) < 250;
}

const NO_MEZCLAR = new Set(["fotos", "fuentes", "avisos", "slug", "solo_google"]);

/** Completa `base` con lo que trae `otro`. Si `otro` no es Google, los campos que trae dejan de ser "solo Google". */
export function mezclar(base: Negocio, otro: Negocio): Negocio {
  const esGoogle = otro.fuentes.some((f) => f.startsWith("google_places:"));
  const b = base as any, o = otro as any;
  for (const k of Object.keys(o)) {
    if (NO_MEZCLAR.has(k)) continue;
    if ((b[k] == null || b[k] === "") && o[k] != null && o[k] !== "") {
      b[k] = o[k];
      if (esGoogle) base.solo_google = [...new Set([...(base.solo_google ?? []), k])];
    }
  }
  if (!esGoogle) base.solo_google = (base.solo_google ?? []).filter((k) => o[k] == null || o[k] === "");
  for (const f of otro.fuentes) if (!base.fuentes.includes(f)) base.fuentes.push(f);
  for (const f of otro.fotos) if (!base.fotos.some((x) => x.url === f.url)) base.fotos.push(f);
  for (const a of otro.avisos) if (!base.avisos.includes(a)) base.avisos.push(a);
  return base;
}
