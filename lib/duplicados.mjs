// Encuentra fichas repetidas en el directorio. No cambia nada: solo agrupa y dice cuál conviene conservar.
export const limpio = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' y ').replace(/[^a-z0-9]+/g, ' ').trim();
export const tel = (s) => { const d = String(s || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? d : ''; };
/** Dirección con número (calle, km o local). "Ponce, Puerto Rico" no identifica un sitio. */
export const direccion = (l) => {
  const d = limpio(l.address).replace(/\b(puerto rico|pr|00\d{3})\b/g, ' ').replace(/\s+/g, ' ').trim();
  return /\d/.test(d) && d.length > 8 ? d : '';
};
const puebloDe = (l) => limpio(String(l.town || '').split(',').pop());
export const protegida = (l) => Boolean(l.owner_id || l.claimed || (l.plan && l.plan !== 'free'));
const puntos = (l) => (protegida(l) ? 1000 : 0) + (l.photo_url ? 100 : 0) + (l.verified ? 20 : 0) + (l.about?.length > 80 ? 8 : 0) +
  ['phone', 'website', 'hours', 'whatsapp'].filter((k) => l[k]).length * 5 + (l.lat != null ? 5 : 0) + (direccion(l) ? 5 : 0);

/** Nombres parecidos: comparten al menos la mitad de las palabras importantes, o difieren en una o dos letras. */
const GENERICAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'the', 'and', 'inc', 'llc', 'corp', 'pr', 'puerto', 'rico', 'restaurant', 'restaurante', 'bar', 'cafe', 'farmacia', 'centro', 'clinica', 'hotel', 'car', 'auto', 'san', 'dr', 'dra']);
function letras(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) nueva[j] = Math.min(nueva[j - 1] + 1, fila[j] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    fila = nueva;
  }
  return fila[b.length];
}
export function parecidos(a, b) {
  const x = limpio(a), y = limpio(b);
  if (!x || !y) return false;
  if (Math.min(x.length, y.length) >= 8 && letras(x, y) <= 2) return true;
  const px = x.split(' ').filter((w) => w.length > 1 && !GENERICAS.has(w)), py = y.split(' ').filter((w) => w.length > 1 && !GENERICAS.has(w));
  const comunes = new Set(px.filter((w) => py.includes(w))).size;
  return comunes > 0 && comunes * 2 >= Math.max(new Set(px).size, new Set(py).size);
}

/** ¿Son el mismo sitio? 'segura': mismo nombre y pueblo, y además el mismo teléfono o la misma dirección con número.
 *  'posible': mismo nombre y pueblo, pero falta un dato para confirmarlo. null: parecen sucursales distintas. */
export function comparar(a, b) {
  // El google_place_id no sirve solo: fichas viejas de negocios distintos comparten el del pueblo.
  const mismoTel = tel(a.phone) && tel(a.phone) === tel(b.phone);
  if (limpio(a.name) !== limpio(b.name)) return mismoTel && parecidos(a.name, b.name) ? 'posible' : null;
  if (!limpio(a.name) || limpio(a.name) !== limpio(b.name) || puebloDe(a) !== puebloDe(b) || !puebloDe(a) || puebloDe(a) === 'puerto rico') return null;
  const ta = tel(a.phone), tb = tel(b.phone), da = direccion(a), db = direccion(b);
  if (da && da === db) return 'segura';
  if (ta && ta === tb) return da && db ? 'posible' : 'segura';
  if (ta && tb) return null;
  return da && db ? null : 'posible';
}

/** Devuelve pares { conservar, repetida, tipo }. Nunca propone retirar una ficha con dueño, reclamada o con plan pago. */
export function buscarDuplicados(fichas) {
  const grupos = new Map();
  const meter = (k, l) => { if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(l); };
  for (const l of fichas) {
    meter('n:' + limpio(l.name) + '|' + puebloDe(l), l);
    if (tel(l.phone)) meter('t:' + tel(l.phone), l);
  }
  const fuera = new Map();
  for (const g of grupos.values()) {
    if (g.length < 2) continue;
    const orden = [...g].sort((a, b) => puntos(b) - puntos(a) || String(a.created_at).localeCompare(String(b.created_at)) || a.id.localeCompare(b.id));
    const quedan = [];
    for (const l of orden) {
      let par = null;
      for (const k of quedan) {
        const tipo = comparar(k, l);
        if (tipo && (!par || (par.tipo === 'posible' && tipo === 'segura'))) par = { conservar: k, repetida: l, tipo };
      }
      if (par && !protegida(l)) {
        const previo = fuera.get(l.id);
        if (!previo || (previo.tipo === 'posible' && par.tipo === 'segura')) fuera.set(l.id, par);
        if (par.tipo === 'segura') continue;
      }
      quedan.push(l);
    }
  }
  // Una ficha que se conserva no puede estar también en la lista de retirar.
  const retiradas = new Set([...fuera.values()].filter((p) => p.tipo === 'segura').map((p) => p.repetida.id));
  return [...fuera.values()].filter((p) => !retiradas.has(p.conservar.id));
}

/** Datos que la ficha conservada no tiene y la repetida sí. */
export function datosQueFaltan(conservar, repetida) {
  if (protegida(conservar)) return {};
  const out = {};
  for (const k of ['phone', 'whatsapp', 'website', 'hours']) if (!conservar[k] && repetida[k]) out[k] = repetida[k];
  if (conservar.lat == null && conservar.lng == null && repetida.lat != null && repetida.lng != null) Object.assign(out, { lat: repetida.lat, lng: repetida.lng });
  if (!conservar.photo_url && repetida.photo_url) Object.assign(out, { photo_url: repetida.photo_url, photo_credit: repetida.photo_credit });
  return out;
}
