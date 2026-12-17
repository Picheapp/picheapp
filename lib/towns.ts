// Coordenadas aproximadas (centro del pueblo/sector). Se usan para el mapa cuando el negocio no tiene ubicación exacta.
export const TOWNS: Record<string, [number, number]> = {
  'viejo san juan': [18.4655, -66.117],
  'puerta de tierra': [18.4615, -66.095],
  condado: [18.4573, -66.0726],
  miramar: [18.455, -66.081],
  santurce: [18.445, -66.064],
  'ocean park': [18.455, -66.054],
  'hato rey': [18.419, -66.06],
  'río piedras': [18.399, -66.05],
  'isla verde': [18.443, -66.021],
  'san juan': [18.4655, -66.1057],
  bayamón: [18.3989, -66.1557],
  guaynabo: [18.3576, -66.111],
  cataño: [18.4413, -66.118],
  carolina: [18.3808, -65.9574],
  'trujillo alto': [18.3547, -66.0074],
  piñones: [18.444, -65.94],
  loíza: [18.4313, -65.8802],
  canóvanas: [18.3793, -65.9013],
  'río grande': [18.3802, -65.8313],
  luquillo: [18.3725, -65.7166],
  fajardo: [18.3258, -65.6524],
  ceiba: [18.2641, -65.6485],
  culebra: [18.303, -65.301],
  vieques: [18.1263, -65.4401],
  naguabo: [18.2116, -65.7349],
  humacao: [18.1497, -65.8274],
  yabucoa: [18.0505, -65.8793],
  caguas: [18.2341, -66.0485],
  gurabo: [18.2544, -65.9729],
  juncos: [18.2275, -65.921],
  cayey: [18.1119, -66.166],
  guavate: [18.135, -66.115],
  cidra: [18.1758, -66.1613],
  aibonito: [18.14, -66.266],
  guayama: [17.9841, -66.1138],
  salinas: [17.9775, -66.298],
  coamo: [18.0799, -66.358],
  'santa isabel': [17.9661, -66.4049],
  'juana díaz': [18.0525, -66.5066],
  ponce: [18.0111, -66.6141],
  peñuelas: [18.0563, -66.7216],
  guayanilla: [18.0191, -66.7918],
  yauco: [18.035, -66.8499],
  guánica: [17.9716, -66.908],
  lajas: [18.0497, -67.0591],
  'la parguera': [17.9744, -67.0469],
  'cabo rojo': [18.0866, -67.1457],
  'san germán': [18.0807, -67.0411],
  'sabana grande': [18.0777, -66.9605],
  hormigueros: [18.1397, -67.1272],
  mayagüez: [18.2013, -67.1397],
  añasco: [18.2827, -67.1396],
  rincón: [18.3402, -67.2499],
  aguada: [18.3794, -67.1882],
  aguadilla: [18.4274, -67.1541],
  moca: [18.3947, -67.1132],
  isabela: [18.5008, -67.0244],
  'san sebastián': [18.3366, -66.9902],
  lares: [18.2947, -66.8771],
  quebradillas: [18.4738, -66.9385],
  camuy: [18.4838, -66.8449],
  hatillo: [18.4863, -66.8254],
  arecibo: [18.4724, -66.7157],
  utuado: [18.2655, -66.7005],
  jayuya: [18.2186, -66.5916],
  adjuntas: [18.1627, -66.7224],
  barceloneta: [18.4505, -66.5385],
  manatí: [18.4316, -66.4838],
  ciales: [18.3361, -66.4688],
  morovis: [18.3258, -66.4066],
  orocovis: [18.2269, -66.3913],
  barranquitas: [18.1866, -66.3063],
  'vega baja': [18.4441, -66.3874],
  'vega alta': [18.4122, -66.3313],
  dorado: [18.4588, -66.2677],
  'toa baja': [18.444, -66.2546],
  'toa alta': [18.3883, -66.2482],
  naranjito: [18.3008, -66.2449],
  corozal: [18.3411, -66.3171],
  comerío: [18.2192, -66.2257],
  'san lorenzo': [18.1897, -65.961],
  'las piedras': [18.183, -65.8663],
  arroyo: [17.9658, -66.0613],
  patillas: [18.0063, -66.0157],
  maunabo: [18.0072, -65.8993],
};

export const PR_CENTER: [number, number] = [18.22, -66.45];

function norm(s: string) {
  return s.toLowerCase().trim();
}

/** Busca coordenadas para un texto tipo "Isla Verde, Carolina" (prueba cada parte). */
export function townCoords(town: string): [number, number] | null {
  const parts = town.split(',').map(norm);
  for (const p of parts) if (TOWNS[p]) return TOWNS[p];
  const whole = norm(town);
  for (const k of Object.keys(TOWNS)) if (whole.includes(k)) return TOWNS[k];
  return null;
}

/** Acepta coordenadas dentro del área de Puerto Rico; nunca desplaza una ubicación real. */
export function validPoint(lat: unknown, lng: unknown): [number, number] | null {
  if (lat == null || lng == null || lat === '' || lng === '') return null;
  const y = Number(lat);
  const x = Number(lng);
  if (!Number.isFinite(y) || !Number.isFinite(x) || y < 17.5 || y > 18.7 || x < -68 || x > -65) return null;
  return [y, x];
}

export function townSlug(town: string) {
  return town
    .split(',')
    .pop()!
    .trim()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
