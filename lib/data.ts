import realData from './real-listings.json';

export type Section = 'servicios' | 'diario' | 'principal';

export type Category = {
  slug: string;
  label: string;
  ab: string;
  bg: string;
  fg: string;
  section: Section;
  icon: string;
  photo?: string;
};

/** Foto libre de Wikimedia Commons (se carga directo desde Commons). */
export function commons(file: string, width = 900) {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
}
export function commonsPage(file: string) {
  return `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`;
}

export type Listing = {
  id: string;
  name: string;
  type: string;
  category: string;
  town: string;
  address: string;
  bg: string;
  featured?: boolean;
  bookable?: boolean;
  about: string;
  photo_url?: string | null;
  photo_credit?: string | null;
  claimed?: boolean;
  verified?: boolean;
  phone?: string | null;
};

export const categories: Category[] = [
  { slug: 'restaurantes', label: 'Restaurantes', ab: 'COMER', bg: '#FDE8D8', fg: '#9A3412', section: 'principal', icon: 'utensils', photo: commons('Mofongo_puertoriqueño.jpg') },
  { slug: 'atracciones', label: 'Atracciones', ab: 'FUN', bg: '#FFF4D6', fg: '#8A5A00', section: 'principal', icon: 'mountain', photo: commons('El_Yunque_Rainforest_08.jpg') },
  { slug: 'eventos', label: 'Eventos', ab: 'TIX', bg: '#F1E8FD', fg: '#6B21A8', section: 'principal', icon: 'ticket', photo: commons('Calle_Fortaleza_with_umbrellas_in_Old_San_Juan,_Puerto_Rico.jpg') },
  { slug: 'alquileres', label: 'Alquileres', ab: 'RENT', bg: '#E0F4FA', fg: '#0F6E8C', section: 'principal', icon: 'key', photo: commons('Colourful_colonial-era_houses_and_cobblestone_streets_-_Old_San_Juan_2021-08-08_17-16-48_1.jpg') },
  { slug: 'playas', label: 'Playas', ab: 'SOL', bg: '#E0F4FA', fg: '#0F6E8C', section: 'principal', icon: 'sun', photo: commons('Flamenco_Beach,_Culebra_Island,_Puerto_Rico.jpg') },
  { slug: 'museos', label: 'Museos', ab: 'ART', bg: '#E8EAF6', fg: '#283593', section: 'principal', icon: 'landmark', photo: commons('Parque_de_Bombas_-_Ponce_Puerto_Rico.jpg') },
  { slug: 'compras', label: 'Compras', ab: 'SHOP', bg: '#E4F2E7', fg: '#1E6B3E', section: 'principal', icon: 'bag', photo: commons('Plaza_Las_Américas_(01).jpg') },
  { slug: 'vida-nocturna', label: 'Vida nocturna', ab: 'BAR', bg: '#F1E8FD', fg: '#6B21A8', section: 'principal', icon: 'glass', photo: commons('Calle_Fortaleza_with_umbrellas_in_Old_San_Juan,_Puerto_Rico.jpg') },
  { slug: 'ofertas', label: 'Ofertas', ab: '%', bg: '#FDE2E4', fg: '#B91C1C', section: 'principal', icon: 'percent' },
  { slug: 'empleos', label: 'Empleos', ab: 'JOB', bg: '#ECEFF3', fg: '#2D3748', section: 'principal', icon: 'briefcase' },
  { slug: 'canchas', label: 'Canchas', ab: 'CAN', bg: '#FDE8D8', fg: '#9A3412', section: 'principal', icon: 'trophy' },
  { slug: 'hospedaje', label: 'Hospedaje', ab: 'BED', bg: '#FFF4D6', fg: '#8A5A00', section: 'principal', icon: 'bed' },
  { slug: 'tours', label: 'Tours', ab: 'TOUR', bg: '#F1E8FD', fg: '#6B21A8', section: 'principal', icon: 'compass' },
  { slug: 'salones-fiestas', label: 'Salones y fiestas', ab: 'FEST', bg: '#E0F4FA', fg: '#0F6E8C', section: 'principal', icon: 'party' },
  { slug: 'reposterias', label: 'Reposterías', ab: 'DULCE', bg: '#E4F2E7', fg: '#1E6B3E', section: 'principal', icon: 'cake' },
  { slug: 'campings', label: 'Campings', ab: 'CAMP', bg: '#E3EEF8', fg: '#102D4B', section: 'principal', icon: 'tent' },
  { slug: 'electricista', label: 'Electricista', ab: 'EL', bg: '#FFF4D6', fg: '#8A5A00', section: 'servicios', icon: 'bolt' },
  { slug: 'plomero', label: 'Plomero', ab: 'PL', bg: '#E3EEF8', fg: '#102D4B', section: 'servicios', icon: 'droplet' },
  { slug: 'contratistas', label: 'Contratistas', ab: 'CO', bg: '#FDE8D8', fg: '#9A3412', section: 'servicios', icon: 'hammer' },
  { slug: 'jardineria', label: 'Jardinería', ab: 'JA', bg: '#E4F2E7', fg: '#1E6B3E', section: 'servicios', icon: 'leaf' },
  { slug: 'aire-acondicionado', label: 'Aire acond.', ab: 'AC', bg: '#E0F4FA', fg: '#0F6E8C', section: 'servicios', icon: 'snow' },
  { slug: 'limpieza', label: 'Limpieza', ab: 'LI', bg: '#F1E8FD', fg: '#6B21A8', section: 'servicios', icon: 'sparkles' },
  { slug: 'mecanico', label: 'Mecánico', ab: 'ME', bg: '#ECEFF3', fg: '#2D3748', section: 'servicios', icon: 'wrench' },
  { slug: 'fumigacion', label: 'Fumigación', ab: 'FU', bg: '#FDE2E4', fg: '#B91C1C', section: 'servicios', icon: 'bug' },
  { slug: 'salud', label: 'Salud', ab: 'SA', bg: '#E3EEF8', fg: '#102D4B', section: 'servicios', icon: 'pulse' },
  { slug: 'abogado', label: 'Abogado', ab: 'AB', bg: '#E8EAF6', fg: '#283593', section: 'servicios', icon: 'scale' },
  { slug: 'contable', label: 'Contable', ab: 'CP', bg: '#E4F2E7', fg: '#1E6B3E', section: 'servicios', icon: 'calculator' },
  { slug: 'servicios-digitales', label: 'Digital', ab: 'DG', bg: '#F1E8FD', fg: '#6B21A8', section: 'servicios', icon: 'monitor' },
  { slug: 'clases', label: 'Clases', ab: 'CL', bg: '#FFF4D6', fg: '#8A5A00', section: 'servicios', icon: 'book' },
  { slug: 'barbero', label: 'Barbero', ab: 'BA', bg: '#FDE2E4', fg: '#B91C1C', section: 'servicios', icon: 'scissors' },
  { slug: 'realtor', label: 'Realtor', ab: 'RE', bg: '#E0F4FA', fg: '#0F6E8C', section: 'servicios', icon: 'home' },
  { slug: 'nanny', label: 'Nanny', ab: 'NA', bg: '#FCE7F3', fg: '#9D174D', section: 'servicios', icon: 'baby' },
  { slug: 'masajes', label: 'Masajes', ab: 'MA', bg: '#E4F2E7', fg: '#1E6B3E', section: 'servicios', icon: 'hand' },
  { slug: 'dj', label: 'DJ', ab: 'DJ', bg: '#F1E8FD', fg: '#6B21A8', section: 'servicios', icon: 'music' },
  { slug: 'estudio-musica', label: 'Estudio', ab: 'MU', bg: '#ECEFF3', fg: '#2D3748', section: 'servicios', icon: 'mic' },
  { slug: 'entrenador', label: 'Entrenador', ab: 'EN', bg: '#FFF4D6', fg: '#8A5A00', section: 'servicios', icon: 'dumbbell' },
  { slug: 'energia-solar', label: 'Energía solar', ab: 'SOL', bg: '#FDE2E4', fg: '#B91C1C', section: 'servicios', icon: 'solar' },
  { slug: 'veterinarios', label: 'Veterinarios y mascotas', ab: 'VET', bg: '#FCE7F3', fg: '#9D174D', section: 'servicios', icon: 'paw' },
  { slug: 'fotografos', label: 'Fotógrafos y video', ab: 'FOTO', bg: '#E8EAF6', fg: '#283593', section: 'servicios', icon: 'camera' },
  { slug: 'seguros', label: 'Seguros', ab: 'SEG', bg: '#ECEFF3', fg: '#2D3748', section: 'servicios', icon: 'shield' },
  { slug: 'mudanzas', label: 'Mudanzas', ab: 'MUD', bg: '#FDE8D8', fg: '#9A3412', section: 'servicios', icon: 'truck' },
  { slug: 'celulares', label: 'Reparación de celulares', ab: 'CEL', bg: '#FFF4D6', fg: '#8A5A00', section: 'servicios', icon: 'phone' },
  { slug: 'camaras-seguridad', label: 'Cámaras y seguridad', ab: 'CCTV', bg: '#F1E8FD', fg: '#6B21A8', section: 'servicios', icon: 'cctv' },
  { slug: 'cerrajeros', label: 'Cerrajeros', ab: 'CE', bg: '#E0F4FA', fg: '#0F6E8C', section: 'servicios', icon: 'lock' },
  { slug: 'imprentas', label: 'Imprentas y rótulos', ab: 'IMP', bg: '#E4F2E7', fg: '#1E6B3E', section: 'servicios', icon: 'printer' },
  { slug: 'catering', label: 'Catering', ab: 'CAT', bg: '#E3EEF8', fg: '#102D4B', section: 'servicios', icon: 'chef' },
  { slug: 'techos', label: 'Techos y pintura', ab: 'TE', bg: '#FDE2E4', fg: '#B91C1C', section: 'servicios', icon: 'roller' },
  { slug: 'piscinas', label: 'Piscinas', ab: 'PIS', bg: '#FCE7F3', fg: '#9D174D', section: 'servicios', icon: 'waves' },
  { slug: 'psicologos', label: 'Psicólogos', ab: 'PSI', bg: '#E8EAF6', fg: '#283593', section: 'servicios', icon: 'brain' },
  { slug: 'cuido-mayores', label: 'Cuido de mayores', ab: 'CM', bg: '#ECEFF3', fg: '#2D3748', section: 'servicios', icon: 'care' },
  { slug: 'agencias-viaje', label: 'Agencias de viaje', ab: 'VIA', bg: '#FDE8D8', fg: '#9A3412', section: 'servicios', icon: 'plane' },
  { slug: 'barberias', label: 'Barberías', ab: 'BB', bg: '#FDE2E4', fg: '#B91C1C', section: 'diario', icon: 'scissors' },
  { slug: 'belleza', label: 'Belleza', ab: 'BE', bg: '#FCE7F3', fg: '#9D174D', section: 'diario', icon: 'sparkles' },
  { slug: 'gimnasios', label: 'Gimnasios', ab: 'GY', bg: '#ECEFF3', fg: '#2D3748', section: 'diario', icon: 'dumbbell' },
  { slug: 'supermercados', label: 'Supermercados', ab: 'SU', bg: '#E4F2E7', fg: '#1E6B3E', section: 'diario', icon: 'cart' },
  { slug: 'farmacias', label: 'Farmacias', ab: 'FA', bg: '#E3EEF8', fg: '#102D4B', section: 'diario', icon: 'pill' },
  { slug: 'dealers', label: 'Dealers', ab: 'AU', bg: '#E0F4FA', fg: '#0F6E8C', section: 'diario', icon: 'car' },
  { slug: 'botes', label: 'Botes', ab: 'BO', bg: '#E0F4FA', fg: '#0F6E8C', section: 'diario', icon: 'anchor', photo: commons('Ferry_trip_from_Fajardo_to_Vieques,_Puerto_Rico.jpg') },
  { slug: 'familia', label: 'Familia', ab: 'FM', bg: '#FFF4D6', fg: '#8A5A00', section: 'diario', icon: 'users', photo: commons('Luquillo_Beach,_Luquillo,_Puerto_Rico.jpg') },
  { slug: 'lavanderias', label: 'Lavanderías', ab: 'LAV', bg: '#FFF4D6', fg: '#8A5A00', section: 'diario', icon: 'washer' },
  { slug: 'escuelas-cuidos', label: 'Escuelas y cuidos', ab: 'ESC', bg: '#F1E8FD', fg: '#6B21A8', section: 'diario', icon: 'school' },
  { slug: 'gasolineras', label: 'Gasolineras', ab: 'GAS', bg: '#E0F4FA', fg: '#0F6E8C', section: 'diario', icon: 'fuel' },
  { slug: 'floristerias', label: 'Floristerías', ab: 'FLOR', bg: '#E4F2E7', fg: '#1E6B3E', section: 'diario', icon: 'flower' },
  { slug: 'iglesias', label: 'Iglesias', ab: 'IGL', bg: '#E3EEF8', fg: '#102D4B', section: 'diario', icon: 'church' },
  { slug: 'bancos', label: 'Bancos y coops', ab: 'BAN', bg: '#FDE2E4', fg: '#B91C1C', section: 'diario', icon: 'piggy' },
  { slug: 'ferreterias', label: 'Ferreterías', ab: 'FER', bg: '#FCE7F3', fg: '#9D174D', section: 'diario', icon: 'drill' },
  { slug: 'mueblerias', label: 'Mueblerías', ab: 'MUE', bg: '#E8EAF6', fg: '#283593', section: 'diario', icon: 'sofa' },
  { slug: 'joyerias', label: 'Joyerías', ab: 'JOY', bg: '#ECEFF3', fg: '#2D3748', section: 'diario', icon: 'gem' },
  { slug: 'opticas', label: 'Ópticas', ab: 'OPT', bg: '#FDE8D8', fg: '#9A3412', section: 'diario', icon: 'glasses' },
  { slug: 'laboratorios', label: 'Laboratorios', ab: 'LAB', bg: '#FFF4D6', fg: '#8A5A00', section: 'diario', icon: 'flask' },
  { slug: 'gobierno', label: 'Gobierno y servicios públicos', ab: 'GOB', bg: '#E0ECFA', fg: '#254C80', section: 'diario', icon: 'landmark' },
  { slug: 'lugares-publicos', label: 'Lugares públicos', ab: 'PUB', bg: '#E0F4FA', fg: '#0F6E8C', section: 'diario', icon: 'pin' },
  { slug: 'transporte-publico', label: 'Transporte público', ab: 'TRA', bg: '#F1E8FD', fg: '#6B21A8', section: 'diario', icon: 'car' },
  { slug: 'funerarias', label: 'Funerarias y cementerios', ab: 'FUN', bg: '#E8EAF6', fg: '#283593', section: 'diario', icon: 'flower' },
  { slug: 'hospitales', label: 'Hospitales', ab: 'HOS', bg: '#F1E8FD', fg: '#6B21A8', section: 'diario', icon: 'hospital' },
  { slug: 'taxis', label: 'Taxis y transporte', ab: 'TAXI', bg: '#E0F4FA', fg: '#0F6E8C', section: 'diario', icon: 'taxi' },
  { slug: 'licorerias', label: 'Licorerías', ab: 'LIC', bg: '#E4F2E7', fg: '#1E6B3E', section: 'diario', icon: 'wine' },
];

const ownListings: Listing[] = [
  {
    id: 'greenville-restaurant',
    name: 'Greenville Restaurant',
    type: 'Restaurante',
    category: 'restaurantes',
    town: 'Puerto Rico',
    address: 'Puerto Rico',
    bg: '#E4F2E7',
    featured: true,
    about: 'Restaurante destacado en Pichea. Escribe directo para reservar mesa o pedir el menú.',
  },
  {
    id: 'vs-car-rental-unico',
    name: 'VS Car Rental by UNICO',
    type: 'Alquiler de autos',
    category: 'alquileres',
    town: 'Puerto Rico',
    address: 'Puerto Rico',
    bg: '#E3EEF8',
    featured: true,
    bookable: true,
    about: 'Disfruta tu viaje a tu ritmo. Alquiler de Jeeps y autos para recorrer la isla.',
  },
  {
    id: 'ginas-johnnys-boats',
    name: 'Gina’s Johnny’s Boats',
    type: 'Alquiler de botes',
    category: 'botes',
    town: 'La Parguera',
    address: 'Carretera 304, La Parguera, Lajas',
    bg: '#E0F4FA',
    featured: true,
    bookable: true,
    about: 'Salidas en bote por La Parguera. Reserva tu fecha y escribe para grupos.',
  },
  {
    id: 'charters',
    name: 'Charters',
    type: 'Alquiler de botes',
    category: 'botes',
    town: 'Puerto Rico',
    address: '1022 Cond. Barranquitas',
    bg: '#DCE7F1',
    bookable: true,
    about: 'Charters privados para grupos y celebraciones.',
  },
  {
    id: 'dave-and-busters-san-juan',
    name: 'Dave & Buster’s San Juan',
    type: 'Familia',
    category: 'familia',
    town: 'San Juan',
    address: '525 Ave. F.D. Roosevelt, San Juan',
    bg: '#F1E8FD',
    featured: true,
    about: 'Juegos, comida y entretenimiento para toda la familia.',
  },
  {
    id: 'albergue-olimpico',
    name: 'Albergue Olímpico Germán Rieckehoff',
    type: 'Familia',
    category: 'familia',
    town: 'Salinas',
    address: 'PR-712 Km. 0.3, Salinas',
    bg: '#FFF4D6',
    about: 'Pasión, disciplina, persistencia. Actividades y facilidades deportivas para la familia.',
  },
  {
    id: 'fiesta-nights-party-bus',
    name: 'Fiesta Nights Party Bus',
    type: 'Party Bus',
    category: 'eventos',
    town: 'Puerto Rico',
    address: 'Puerto Rico',
    bg: '#F1E8FD',
    featured: true,
    bookable: true,
    phone: '7873663551',
    about: 'Party bus para cumpleaños, despedidas de soltera, quinceañeros y fiestas teen.',
  },
  {
    id: 'borinquen-home-improvements',
    name: 'Borinquen Home Improvements',
    type: 'Contratista',
    category: 'contratistas',
    town: 'Puerto Rico',
    address: 'Puerto Rico',
    bg: '#FDE8D8',
    featured: true,
    about: 'Mejoras y remodelaciones para el hogar.',
  },
  {
    id: 'ac-electric-inc',
    name: 'AC Electric, Inc.',
    type: 'Electricista',
    category: 'electricista',
    town: 'Puerto Rico',
    address: 'Puerto Rico',
    bg: '#FFF4D6',
    about: 'Servicios eléctricos residenciales y comerciales.',
  },
  {
    id: 'unico-auto',
    name: 'ÚNICO AUTO',
    type: 'Autos',
    category: 'dealers',
    town: 'Puerto Rico',
    address: 'Puerto Rico',
    bg: '#E4F2E7',
    featured: true,
    about: 'Venta de autos. Del mismo grupo que VS Car Rental by UNICO.',
  },
];

type RealRow = { id: string; name: string; category: string; type: string; town: string; address: string; about: string; photo: string | null };

const BGS = ['#E4F2E7', '#E3EEF8', '#E0F4FA', '#F1E8FD', '#FFF4D6', '#FDE8D8', '#FCE7F3'];

export const realListings: Listing[] = (realData as RealRow[]).map((r, i) => ({
  id: r.id,
  name: r.name,
  type: r.type,
  category: r.category,
  town: r.town,
  address: r.address,
  about: r.about,
  bg: BGS[i % BGS.length],
  photo_url: r.photo ? commons(r.photo) : null,
  photo_credit: r.photo ? commonsPage(r.photo) : null,
  claimed: false,
  verified: false,
  featured: Boolean(r.photo) && i % 3 === 0,
}));

export const listings: Listing[] = [
  ...ownListings.map((l) => ({ ...l, claimed: true, verified: true })),
  ...realListings,
];

// Solo categorías donde una foto genérica no confunde (un plato de comida, no un lugar específico).
const GENERIC_PHOTO = ['restaurantes'];

export function categoryPhoto(slug: string): string | undefined {
  if (!GENERIC_PHOTO.includes(slug)) return undefined;
  return categories.find((c) => c.slug === slug)?.photo;
}

export const hashtags = ['tripletas', 'playa', 'barbería', 'carwash', 'botes', 'sushi'];

export function getCategory(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
}

export function getListing(id: string): Listing | undefined {
  return listings.find((l) => l.id === id);
}

export function searchListings(q: string): Listing[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return listings.filter((l) =>
    [l.name, l.type, l.category, l.town, l.address].some((f) => f.toLowerCase().includes(s)),
  );
}

export function searchCategories(q: string): Category[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return categories.filter((c) => c.label.toLowerCase().includes(s) || c.slug.includes(s));
}
