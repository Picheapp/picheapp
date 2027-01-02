// Lugares turísticos, negocios y servicios públicos (enero 2027).
// Se carga UNA sola vez y solo en producción: así, si un admin retira o borra una ficha, el próximo build no la revive.
import { readFileSync } from 'node:fs';

export const LOTE = 'contenido-2027-01';
const BGS = ['#E4F2E7', '#E3EEF8', '#E0F4FA', '#F1E8FD', '#FFF4D6', '#FDE8D8', '#FCE7F3'];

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

/** Decide qué es nuevo y a qué ficha existente (sin dueño y sin foto) solo le falta la foto. */
export function planear(existentes, { lugares, negocios }) {
  const ids = new Set(existentes.map((e) => e.id));
  const nombres = new Map(), telefonos = new Set();
  for (const e of existentes) {
    const n = limpio(e.name);
    nombres.set(n, [...(nombres.get(n) || []), e]);
    for (const t of [tel(e.phone), tel(e.whatsapp)]) if (t) telefonos.add(t);
  }
  const nuevos = [], fotos = [];
  let repetidos = 0;
  for (const l of lugares) {
    const iguales = [limpio(l.name), ...(l.alias || [])].flatMap((n) => nombres.get(n) || []);
    if (iguales.length || ids.has(l.id)) {
      repetidos++;
      const e = iguales.find((x) => !x.photo_url && !x.claimed && !x.owner_id);
      if (e && l.photo && !iguales.some((x) => x.photo_url)) fotos.push({ id: e.id, photo: l.photo, credit: l.credit });
      continue;
    }
    nuevos.push(l); ids.add(l.id);
  }
  for (const b of negocios) {
    if (ids.has(b.id) || telefonos.has(tel(b.phone)) || (nombres.get(limpio(b.name)) || []).some((e) => mismoSitio(b, e))) { repetidos++; continue; }
    nuevos.push(b); ids.add(b.id);
  }
  return { nuevos, fotos, repetidos };
}

export async function cargarContenido(sql, { produccion = process.env.VERCEL_ENV === 'production' } = {}) {
  if (!produccion) { console.log(`[migrate] ${LOTE}: solo se carga en producción.`); return null; }
  const datos = JSON.parse(readFileSync(new URL('../lib/contenido-2027-01.json', import.meta.url), 'utf8'));
  return sql.begin(async (tx) => {
    await tx.unsafe(`create table if not exists public.content_batches (id text primary key, applied_at timestamptz not null default now(), detail jsonb);
      alter table public.content_batches enable row level security;
      revoke all on public.content_batches from public, anon, authenticated;`);
    const [turno] = await tx`insert into public.content_batches (id) values (${LOTE}) on conflict (id) do nothing returning id`;
    if (!turno) { console.log(`[migrate] ${LOTE}: ya estaba cargado.`); return null; }
    const existentes = await tx`select id, name, town, phone, whatsapp, lat, lng, photo_url, claimed, owner_id from public.listings`;
    const { nuevos, fotos, repetidos } = planear(existentes, datos);
    // Fecha anterior a las fichas actuales: los negocios que ya estaban conservan su puesto en el inicio y en las listas.
    const base = Date.parse('2024-01-01T00:00:00Z');
    const filas = nuevos.map((l, i) => ({
      id: l.id, name: l.name, type: l.type, category: l.category, town: l.town, address: l.address, about: l.about,
      bg: BGS[i % BGS.length], featured: false, bookable: false, verified: false, claimed: false, status: 'approved',
      phone: l.phone || null, website: l.website || null, facebook: l.facebook || null, instagram: l.instagram || null,
      photo_url: l.photo || null, photo_credit: l.credit || null, lat: l.lat ?? null, lng: l.lng ?? null,
      created_at: new Date(base - i * 60000),
    }));
    let puestos = 0;
    for (let i = 0; i < filas.length; i += 100) {
      const r = await tx`insert into public.listings ${tx(filas.slice(i, i + 100))} on conflict (id) do nothing`;
      puestos += r.count;
    }
    let conFoto = 0;
    for (const f of fotos) {
      const r = await tx`update public.listings set photo_url = ${f.photo}, photo_credit = ${f.credit} where id = ${f.id} and photo_url is null and claimed = false and owner_id is null`;
      conFoto += r.count;
    }
    const detalle = { antes: existentes.length, nuevos: puestos, fotos: conFoto, repetidos };
    await tx`update public.content_batches set detail = ${tx.json(detalle)} where id = ${LOTE}`;
    console.log(`[migrate] ${LOTE}: ${JSON.stringify(detalle)}`);
    return detalle;
  });
}
