// Decide qué fichas del lote de enero 2027 (lib/contenido-2027-01.json) son nuevas y cuáles completan una ficha que ya existe.

export const LOTE = 'contenido-2027-01';
export const BGS = ['#E4F2E7', '#E3EEF8', '#E0F4FA', '#F1E8FD', '#FFF4D6', '#FDE8D8', '#FCE7F3'];

export const limpio = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const tel = (s) => { const d = String(s || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? d : ''; };
function metros(a, b) {
  if ([a.lat, a.lng, b.lat, b.lng].some((n) => n === null || n === undefined)) return Infinity;
  const r = Math.PI / 180;
  const x = (Number(b.lng) - Number(a.lng)) * r * Math.cos(((Number(a.lat) + Number(b.lat)) / 2) * r);
  return Math.hypot(x, (Number(b.lat) - Number(a.lat)) * r) * 6371000;
}
/** Mismo nombre no basta: una cadena puede tener varias sucursales. */
function mismoSitio(a, b) {
  const d = metros(a, b);
  if (d < 400) return true;
  const ta = limpio(a.town), tb = limpio(b.town);
  return d === Infinity ? !ta || !tb || tb === 'puerto rico' || ta.includes(tb) || tb.includes(ta) : ta === tb && d < 3000;
}

/** Una ficha existente sin dueño puede recibir la foto y la ubicación que le falten; nunca se cambia lo que ya tiene. */
function completar(e, l) {
  if (e.claimed || e.owner_id) return null;
  const cambio = {};
  if (!e.photo_url && l.photo) Object.assign(cambio, { photo_url: l.photo, photo_credit: l.credit });
  if ((e.lat ?? null) === null && (e.lng ?? null) === null && l.lat && l.lng) Object.assign(cambio, { lat: l.lat, lng: l.lng });
  return Object.keys(cambio).length ? { id: e.id, cambio } : null;
}

/** Separa lo nuevo de lo repetido y de lo que solo hay que completar. */
export function planear(existentes, { lugares, negocios }) {
  const ids = new Set(existentes.map((e) => e.id));
  const nombres = new Map(), telefonos = new Set();
  for (const e of existentes) {
    const n = limpio(e.name);
    nombres.set(n, [...(nombres.get(n) || []), e]);
    for (const t of [tel(e.phone), tel(e.whatsapp)]) if (t) telefonos.add(t);
  }
  const nuevos = [], completa = [];
  let repetidos = 0;
  for (const l of lugares) {
    const iguales = [limpio(l.name), ...(l.alias || [])].flatMap((n) => nombres.get(n) || []);
    if (iguales.length || ids.has(l.id)) {
      repetidos++;
      // Una sola ficha recibe la foto: la misma foto en dos nombres distintos se oculta en el sitio.
      const conFoto = iguales.some((x) => x.photo_url);
      const c = iguales.map((e) => completar(e, conFoto ? { ...l, photo: null } : l)).find(Boolean);
      if (c) completa.push(c);
      continue;
    }
    nuevos.push(l); ids.add(l.id);
  }
  for (const b of negocios) {
    const igual = (nombres.get(limpio(b.name)) || []).find((e) => mismoSitio(b, e));
    if (ids.has(b.id) || telefonos.has(tel(b.phone)) || igual) {
      repetidos++;
      const c = igual && completar(igual, b);
      if (c) completa.push(c);
      continue;
    }
    nuevos.push(b); ids.add(b.id);
  }
  return { nuevos, completa, repetidos };
}
