/** Todo lo que se alquila en Pichea. Alimenta Explorar, /explorar/alquileres y el formulario de publicar. */
export type RentalGroup = 'aventura' | 'vehiculos' | 'agua' | 'espacios' | 'fiestas' | 'equipos';
export type RentalType = {
  slug: string; label: string; en: string;
  /** Lo que se guarda en listings.type al publicar. */
  type: string;
  group: RentalGroup; emoji: string; icon: string; bg: string; fg: string;
  /** Sale en Explorar sin abrir la pestaña. */
  top: boolean;
  /** Se comparan con texto en minúsculas y sin acentos. `name` solo cuenta si la ficha no dice qué alquila. */
  types: RegExp; name: RegExp;
  words: string;
};
type Row = { type: string; name: string; category: string };

export const RENTAL_GROUPS: { key: RentalGroup; es: string; en: string }[] = [
  { key: 'aventura', es: 'Aventura y dos ruedas', en: 'Adventure & two wheels' },
  { key: 'vehiculos', es: 'Carros y transporte', en: 'Cars & transportation' },
  { key: 'agua', es: 'En el agua', en: 'On the water' },
  { key: 'espacios', es: 'Canchas, casas y espacios', en: 'Courts, homes & spaces' },
  { key: 'fiestas', es: 'Para tu fiesta', en: 'For your party' },
  { key: 'equipos', es: 'Equipos y herramientas', en: 'Tools & equipment' },
];

export const RENTAL_TYPES: RentalType[] = [
  { slug: 'canam', label: 'Can-Am y UTV', en: 'Can-Am & UTV', type: 'Alquiler de Can-Am y UTV', group: 'aventura', emoji: '🏜️', icon: 'r-utv', bg: '#FDE8D8', fg: '#9A3412', top: true, types: /can.?am|\butv\b|side by side|polaris/, name: /can.?am|\butv\b|side by side/, words: 'canam polaris side by side' },
  { slug: 'motoras', label: 'Motoras', en: 'Motorcycles', type: 'Alquiler de motoras', group: 'aventura', emoji: '🏍️', icon: 'r-motora', bg: '#FDE2E4', fg: '#B91C1C', top: true, types: /motora|motocicleta|motorcycle/, name: /\b(motoras?|motocicletas?|motorcycles?)\b/, words: 'moto motocicleta' },
  { slug: 'kayaks', label: 'Kayaks y paddle', en: 'Kayaks & paddle', type: 'Alquiler de kayaks y paddle boards', group: 'agua', emoji: '🛶', icon: 'r-kayak', bg: '#E0F4FA', fg: '#0F6E8C', top: true, types: /kayak|paddle|canoa/, name: /kayak|paddle ?board|\bcanoas?\b/, words: 'sup canoa' },
  { slug: 'gazebos', label: 'Gazebos y carpas', en: 'Canopies & tents', type: 'Alquiler de gazebos y carpas', group: 'fiestas', emoji: '⛺', icon: 'r-gazebo', bg: '#E4F2E7', fg: '#1E6B3E', top: true, types: /gazebo|gasebo|carpa|\btoldos?\b/, name: /gazebo|gasebo|\bcarpas?\b|\btoldos?\b/, words: 'gasebo toldo' },
  { slug: 'canchas', label: 'Canchas deportivas', en: 'Sports courts', type: 'Alquiler de canchas deportivas', group: 'espacios', emoji: '🏀', icon: 'trophy', bg: '#FFF4D6', fg: '#8A5A00', top: true, types: /cancha/, name: /\bcanchas?\b/, words: 'baloncesto padel tenis futbol' },
  { slug: 'deportivos', label: 'Carros deportivos', en: 'Sports cars', type: 'Alquiler de carros deportivos', group: 'vehiculos', emoji: '🏎️', icon: 'r-deportivo', bg: '#FDE2E4', fg: '#B91C1C', top: true, types: /deportivos?$|exotic|sports? car|(autos?|carros?|vehiculos?) de lujo/, name: /exotic|sports? cars?|(autos?|carros?) (deportivos?|de lujo)/, words: 'lujo exoticos' },
  { slug: 'autos', label: 'Carros regulares', en: 'Cars', type: 'Alquiler de autos', group: 'vehiculos', emoji: '🚗', icon: 'car', bg: '#E8EAF6', fg: '#283593', top: true, types: /^(?!.*(deportiv|lujo|golf)).*(\b(autos?|carros?|vehiculos?)\b|(car|auto) rental)/, name: /\b(car|auto) rental\b|rent.?a.?car|alquiler de (autos|carros)/, words: 'autos sedan rent a car' },
  { slug: 'suv', label: 'SUV y Jeeps', en: 'SUVs & Jeeps', type: 'Alquiler de SUV y Jeeps', group: 'vehiculos', emoji: '🚙', icon: 'r-suv', bg: '#E4F2E7', fg: '#1E6B3E', top: true, types: /\bsuvs?\b|\bjeeps?\b/, name: /\bsuvs?\b|\bjeeps?\b/, words: 'jeep wrangler guagua' },
  { slug: 'limusinas', label: 'Limusinas', en: 'Limousines', type: 'Alquiler de limusinas', group: 'vehiculos', emoji: '🎩', icon: 'r-limusina', bg: '#ECEFF3', fg: '#2D3748', top: true, types: /limusina|limosina|limou?s/, name: /limusina|limosina|\blimou?s/, words: 'limosina limo' },
  { slug: 'botes', label: 'Botes y yates', en: 'Boats & yachts', type: 'Alquiler de botes', group: 'agua', emoji: '⛵', icon: 'r-bote', bg: '#E0F4FA', fg: '#0F6E8C', top: true, types: /\bbotes?\b|\byates?\b|lancha|velero|catamaran|charter/, name: /\b(botes?|yates?|lanchas?|boats?|yachts?|charters?)\b/, words: 'lancha yate velero barco' },
  { slug: 'jetski', label: 'Jet skis', en: 'Jet skis', type: 'Alquiler de jet skis', group: 'agua', emoji: '🌊', icon: 'r-jetski', bg: '#E8EAF6', fg: '#283593', top: true, types: /jet.?ski|moto acuatica/, name: /jet.?ski/, words: 'moto acuatica waverunner' },
  { slug: 'hospedaje', label: 'Casas y hospedajes', en: 'Homes & stays', type: 'Alquiler de casas y hospedajes', group: 'espacios', emoji: '🏡', icon: 'home', bg: '#FFF4D6', fg: '#8A5A00', top: true, types: /hospedaje|apartamento|\bvillas?\b|hotel|alojamiento|\bcasas?\b(?! de brinco)|cabana/, name: /\b(casa|casita|villas?|village|apartamentos?|penthouse|hospedaje|parador|cabanas?|bed & breakfast)\b/, words: 'apartamento villa airbnb cabaña' },
  { slug: 'fourtracks', label: 'Four tracks (ATV)', en: 'ATVs', type: 'Alquiler de four tracks', group: 'aventura', emoji: '🛞', icon: 'r-atv', bg: '#FFF4D6', fg: '#8A5A00', top: false, types: /four.?track|\batvs?\b|cuatrimoto/, name: /four.?track|\batvs?\b/, words: 'atv cuatrimoto' },
  { slug: 'scooters', label: 'Scooters', en: 'Scooters', type: 'Alquiler de scooters', group: 'aventura', emoji: '🛵', icon: 'r-scooter', bg: '#F1E8FD', fg: '#6B21A8', top: false, types: /scooter/, name: /\bscooters?\b/, words: 'electrico patineta' },
  { slug: 'bicicletas', label: 'Bicicletas', en: 'Bikes', type: 'Alquiler de bicicletas', group: 'aventura', emoji: '🚲', icon: 'r-bici', bg: '#E4F2E7', fg: '#1E6B3E', top: false, types: /bicicleta|\be?-?bikes?\b/, name: /\b(bicicletas?|e-?bikes?|bikes?)\b/, words: 'bike ebike' },
  { slug: 'golf', label: 'Carritos de golf', en: 'Golf carts', type: 'Alquiler de carritos de golf', group: 'vehiculos', emoji: '⛳', icon: 'r-golf', bg: '#E4F2E7', fg: '#1E6B3E', top: false, types: /(carritos?|carros?) de golf|golf cart/, name: /(carritos?|carros?) de golf|golf carts?/, words: 'golf cart vieques culebra' },
  { slug: 'vans', label: 'Vans y guaguas', en: 'Vans & buses', type: 'Alquiler de vans y guaguas', group: 'vehiculos', emoji: '🚐', icon: 'r-van', bg: '#E0F4FA', fg: '#0F6E8C', top: false, types: /\bvans?\b|guagua|minibus|autobus/, name: /\bvans?\b|\bguaguas?\b|minibus/, words: 'minibus autobus sprinter pasajeros' },
  { slug: 'pickups', label: 'Pickups y camiones', en: 'Pickups & trucks', type: 'Alquiler de pickups y camiones', group: 'vehiculos', emoji: '🛻', icon: 'r-camion', bg: '#FDE8D8', fg: '#9A3412', top: false, types: /pick.?up|\bcamion|\btruck/, name: /pick.?ups?\b|\bcamion(es)?\b/, words: 'mudanza truck troca' },
  { slug: 'salones', label: 'Salones de actividades', en: 'Party venues', type: 'Alquiler de salones de actividades', group: 'espacios', emoji: '🎉', icon: 'party', bg: '#F1E8FD', fg: '#6B21A8', top: false, types: /\bsalon(es)?\b/, name: /\bsalon(es)? de (actividades|fiestas?|eventos)\b/, words: 'fiesta boda quinceañero' },
  { slug: 'campers', label: 'Campers', en: 'Campers & RVs', type: 'Alquiler de campers', group: 'espacios', emoji: '🏕️', icon: 'r-camper', bg: '#E4F2E7', fg: '#1E6B3E', top: false, types: /camper|casa rodante|\brvs?\b/, name: /\bcampers?\b|\brv\b/, words: 'rv casa rodante' },
  { slug: 'locales', label: 'Locales y oficinas', en: 'Offices & retail', type: 'Alquiler de locales y oficinas', group: 'espacios', emoji: '🏢', icon: 'r-local', bg: '#ECEFF3', fg: '#2D3748', top: false, types: /\blocal(es)?\b|oficina|coworking/, name: /\boficinas?\b|coworking|locales comerciales/, words: 'coworking comercial' },
  { slug: 'sillas', label: 'Mesas y sillas', en: 'Tables & chairs', type: 'Alquiler de mesas y sillas', group: 'fiestas', emoji: '🪑', icon: 'r-silla', bg: '#FDE8D8', fg: '#9A3412', top: false, types: /\bmesas?\b|\bsillas?\b/, name: /\bmesas\b|\bsillas\b/, words: 'manteles fiesta' },
  { slug: 'inflables', label: 'Casas de brinco', en: 'Bounce houses', type: 'Alquiler de casas de brinco', group: 'fiestas', emoji: '🎈', icon: 'r-inflable', bg: '#FDE2E4', fg: '#B91C1C', top: false, types: /brinco|inflable|bounce/, name: /brinco|inflable|bounce/, words: 'inflables brincos nenes' },
  { slug: 'sonido', label: 'Sonido y luces', en: 'Sound & lights', type: 'Alquiler de sonido y luces', group: 'fiestas', emoji: '🔊', icon: 'r-sonido', bg: '#F1E8FD', fg: '#6B21A8', top: false, types: /sonido|\bluces\b|karaoke|tarima/, name: /sonido|karaoke|\btarimas?\b/, words: 'karaoke tarima bocinas' },
  { slug: 'trajes', label: 'Trajes y gowns', en: 'Suits & gowns', type: 'Alquiler de trajes y gowns', group: 'fiestas', emoji: '🤵', icon: 'r-traje', bg: '#E8EAF6', fg: '#283593', top: false, types: /\btrajes?\b|\bgowns?\b|tuxedo|etiqueta/, name: /\bgowns?\b|tuxedo|\btrajes\b/, words: 'tuxedo etiqueta prom boda' },
  { slug: 'equipos', label: 'Herramientas y equipos', en: 'Tools & equipment', type: 'Alquiler de equipos y herramientas', group: 'equipos', emoji: '🧰', icon: 'r-herramienta', bg: '#ECEFF3', fg: '#2D3748', top: false, types: /\bequipos\b|herramienta/, name: /\btool rental\b|herramientas/, words: 'taladro andamios' },
  { slug: 'maquinaria', label: 'Maquinaria pesada', en: 'Heavy equipment', type: 'Alquiler de maquinaria pesada', group: 'equipos', emoji: '🚜', icon: 'r-maquinaria', bg: '#FFF4D6', fg: '#8A5A00', top: false, types: /maquinaria|equipo pesado|excavadora|\bdigger|bobcat/, name: /maquinaria|excavadora|bobcat/, words: 'digger excavadora bobcat grua' },
  { slug: 'plantas', label: 'Plantas eléctricas', en: 'Power generators', type: 'Alquiler de plantas eléctricas', group: 'equipos', emoji: '⚡', icon: 'r-planta', bg: '#FDE8D8', fg: '#9A3412', top: false, types: /plantas? electrica|generador/, name: /plantas? electrica|generador/, words: 'generador luma apagon' },
  { slug: 'camaras', label: 'Cámaras y drones', en: 'Cameras & drones', type: 'Alquiler de cámaras y drones', group: 'equipos', emoji: '📷', icon: 'camera', bg: '#E8EAF6', fg: '#283593', top: false, types: /\bcamaras?\b|\bdrones?\b/, name: /\bdrones?\b|\bcamaras\b/, words: 'foto video dron lentes' },
  { slug: 'trailers', label: 'Trailers', en: 'Trailers', type: 'Alquiler de trailers', group: 'equipos', emoji: '🚛', icon: 'r-trailer', bg: '#E0F4FA', fg: '#0F6E8C', top: false, types: /\btrailers?\b|\bcarretones?\b/, name: /\btrailers?\b/, words: 'carreton arrastre' },
  { slug: 'almacenes', label: 'Vagones y storage', en: 'Storage & containers', type: 'Alquiler de vagones y storage', group: 'equipos', emoji: '📦', icon: 'r-vagon', bg: '#ECEFF3', fg: '#2D3748', top: false, types: /\bvagon(es)?\b|storage|almacen/, name: /\bvagon(es)?\b|storage/, words: 'almacen contenedor mini storage' },
  { slug: 'banos', label: 'Baños portátiles', en: 'Portable toilets', type: 'Alquiler de baños portátiles', group: 'equipos', emoji: '🚻', icon: 'r-bano', bg: '#E0F4FA', fg: '#0F6E8C', top: false, types: /banos? portatil/, name: /banos? portatil/, words: 'sanitarios' },
];

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const getRentalType = (slug?: string | null) => RENTAL_TYPES.find((r) => r.slug === slug);

export function rentalMatches(r: RentalType, query: string) {
  const text = norm(`${r.label} ${r.en} ${r.type} ${r.words}`);
  // "canam", "can am" y "Can-Am" encuentran lo mismo.
  const flat = (s: string) => s.replace(/[^a-z0-9]/g, '');
  const q = norm(query);
  return !q || text.includes(q) || (flat(q).length > 2 && flat(text).includes(flat(q)));
}

/** Otras categorías con fichas que también se alquilan. Así nadie tiene que publicar dos veces. */
export const RENTAL_CROSS_CATEGORIES = ['botes', 'canchas', 'salones-fiestas'];
export function crossRentalSlugs(r: Row): string[] {
  const type = norm(r.type || '');
  const text = `${type} ${norm(r.name || '')}`;
  if (r.category === 'botes') {
    if (/\btours?\b|excursion/.test(type)) return [];
    if (/kayak|paddle/.test(text)) return ['kayaks'];
    if (/jet.?ski/.test(text)) return ['jetski'];
    return /alquiler|rental|charter|velero/.test(text) ? ['botes'] : [];
  }
  if (r.category === 'canchas') return /privad|alquiler|rental/.test(text) ? ['canchas'] : [];
  if (r.category === 'salones-fiestas') return ['salones'];
  return [];
}
export const isRentalListing = (r: Row) => r.category === 'alquileres' || crossRentalSlugs(r).length > 0;
