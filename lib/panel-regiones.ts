// Agrupaciones geográficas de Pichea. No describen el origen de los visitantes.
export const regiones = {
  metro: { label: 'Metro', icon: 'home', tone: 'blue', municipios: ['Bayamón','Carolina','Cataño','Guaynabo','San Juan','Toa Baja','Trujillo Alto'] },
  norte: { label: 'Norte', icon: 'route', tone: 'teal', municipios: ['Arecibo','Barceloneta','Camuy','Dorado','Florida','Hatillo','Manatí','Vega Alta','Vega Baja'] },
  sur: { label: 'Sur', icon: 'pin', tone: 'orange', municipios: ['Arroyo','Guánica','Guayama','Guayanilla','Juana Díaz','Patillas','Peñuelas','Ponce','Salinas','Santa Isabel','Yauco'] },
  este: { label: 'Este e islas', icon: 'globe', tone: 'blue', municipios: ['Canóvanas','Ceiba','Culebra','Fajardo','Gurabo','Humacao','Juncos','Las Piedras','Loíza','Luquillo','Maunabo','Naguabo','Río Grande','San Lorenzo','Vieques','Yabucoa'] },
  oeste: { label: 'Oeste', icon: 'route', tone: 'violet', municipios: ['Aguada','Aguadilla','Añasco','Cabo Rojo','Hormigueros','Isabela','Lajas','Mayagüez','Moca','Quebradillas','Rincón','Sabana Grande','San Germán','San Sebastián'] },
  centro: { label: 'Centro', icon: 'pin', tone: 'teal', municipios: ['Adjuntas','Aguas Buenas','Aibonito','Barranquitas','Caguas','Cayey','Ciales','Cidra','Coamo','Comerío','Corozal','Jayuya','Lares','Las Marías','Maricao','Morovis','Naranjito','Orocovis','Toa Alta','Utuado','Villalba'] },
  'sin-region': { label: 'Sin región', icon: 'pin', tone: 'gray', municipios: [] },
} as const;

export type Region = keyof typeof regiones;
type Ficha = { id: string; town?: string | null };
const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
const claves = Object.keys(regiones) as Region[];
const porPueblo = new Map(claves.flatMap((region) => regiones[region].municipios.map((pueblo) => [norm(pueblo), region] as const)));
const sectores: Record<string, Region> = { condado:'metro', santurce:'metro', 'viejo san juan':'metro', 'hato rey':'metro', 'rio piedras':'metro', 'isla verde':'metro', miramar:'metro', 'ocean park':'metro', 'puerta de tierra':'metro', pinones:'este', 'la parguera':'oeste', guavate:'centro' };

export function regionDe(town?: string | null): Region {
  const partes = (town ?? '').split(',').map(norm);
  for (const parte of [...partes].reverse()) {
    const match = porPueblo.get(parte);
    if (match) return match;
  }
  return partes.map((p) => Object.hasOwn(sectores, p) ? sectores[p] : null).find(Boolean) ?? 'sin-region';
}

export function agruparRegiones(listings: Ficha[]) {
  const count = new Map<Region, number>();
  for (const l of listings) {
    const r = regionDe(l.town);
    count.set(r, (count.get(r) ?? 0) + 1);
  }
  return claves.filter((r) => count.has(r)).map((region) => ({ region, count: count.get(region) ?? 0, ...regiones[region] }));
}

export function acotarPanel<T extends Ficha>(listings: T[], valor?: string, listingId?: string) {
  const region = claves.find((r) => r === valor) ?? null;
  const enRegion = region ? listings.filter((l) => regionDe(l.town) === region) : listings;
  const chosen = enRegion.find((l) => l.id === listingId) ?? null;
  return { region, chosen, enRegion, items: chosen ? [chosen] : enRegion };
}
