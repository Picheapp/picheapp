import { RENTAL_TYPES, crossRentalSlugs } from './rental-types.ts';

type Listing = { id: string; type: string; name: string; category: string };
type Service = { slug: string; label: string; icon: string };
type Rule = { slug: string; label: string; icon: string; types: RegExp; name?: RegExp };
export type Subcategory = { slug: string; label: string; icon: string; count: number };

const rules: Record<string, Rule[]> = {
  gobierno: [
    { slug:'alcaldias', label:'Alcaldías', icon:'🏛️', types:/alcaldia/ },
    { slug:'oficinas', label:'Oficinas de gobierno', icon:'🏢', types:/oficina de gobierno|oficina de servicio al ciudadano/ },
    { slug:'cesco', label:'CESCO', icon:'🪪', types:/cesco/ },
    { slug:'registro-demografico', label:'Registro Demográfico', icon:'📄', types:/registro demografico/ },
    { slug:'hacienda', label:'Hacienda y colecturías', icon:'🧾', types:/hacienda|colecturia/ },
    { slug:'crim', label:'CRIM', icon:'📑', types:/\bcrim\b/ },
    { slug:'tribunales', label:'Tribunales', icon:'⚖️', types:/tribunal/ },
    { slug:'policia', label:'Policía', icon:'🛡️', types:/policia/ },
    { slug:'bomberos', label:'Bomberos', icon:'🚒', types:/bomberos/ },
    { slug:'correos', label:'Correos', icon:'✉️', types:/postal/ },
    { slug:'legislatura', label:'Sedes legislativas', icon:'🏛️', types:/legislativa/ },
    { slug:'emergencias', label:'Manejo de emergencias', icon:'🚨', types:/manejo de emergencias/ },
    { slug:'bibliotecas', label:'Bibliotecas', icon:'📚', types:/biblioteca/ },
  ],
  'lugares-publicos': [
    { slug:'parques', label:'Parques', icon:'🌳', types:/parque/ },
    { slug:'plazas', label:'Plazas públicas', icon:'🏛️', types:/plaza|fuente/ },
    { slug:'centros-comunitarios', label:'Centros comunitarios', icon:'🤝', types:/comunitari/ },
    { slug:'monumentos', label:'Monumentos', icon:'🏛️', types:/monumento/ },
  ],
  'transporte-publico': [
    { slug:'aeropuertos', label:'Aeropuertos y terminales aéreas', icon:'✈️', types:/aeropuerto|terminal aerea/ },
    { slug:'tren', label:'Tren', icon:'🚆', types:/tren/ },
    { slug:'guaguas', label:'Guaguas', icon:'🚌', types:/guagua/ },
    { slug:'ferry', label:'Transporte marítimo', icon:'⛴️', types:/maritimo/ },
    { slug:'estacionamientos', label:'Estacionamientos', icon:'🅿️', types:/estacionamiento/ },
  ],
  funerarias: [
    { slug:'funerarias', label:'Funerarias', icon:'🌷', types:/funeraria/ },
    { slug:'cementerios', label:'Cementerios', icon:'🌿', types:/cementerio/ },
  ],
  hospitales: [
    { slug:'hospitales', label:'Hospitales', icon:'🏥', types:/hospital/ },
    { slug:'urgencias', label:'Salas de emergencias', icon:'🚑', types:/emergencia|urgencia/ },
    { slug:'veteranos', label:'Hospitales de veteranos', icon:'🩺', types:/veterano/ },
  ],
  restaurantes: [
    { slug:'criolla', label:'Comida criolla', icon:'🍛', types:/crioll|puertorriquen|lechonera/, name:/\b(mofongo|lechonera)\b/ },
    { slug:'cafe', label:'Cafés', icon:'☕', types:/\b(cafe|cafeteria|coffee shop|cafe bar)\b/ },
    { slug:'pizza', label:'Pizzerías', icon:'🍕', types:/pizzer|\bpizza\b/, name:/\b(pizza|pizzeria)\b/ },
    { slug:'sushi', label:'Sushi', icon:'🍣', types:/\bsushi\b/, name:/\bsushi\b/ },
    { slug:'panaderias', label:'Panaderías', icon:'🥐', types:/panader|reposter|bakery/ },
    { slug:'mariscos', label:'Mariscos', icon:'🦐', types:/marisco|marisquer|seafood/ },
    { slug:'barras', label:'Barras', icon:'🍹', types:/\b(bar|barra|pub)\b/ },
    { slug:'kioscos', label:'Kioscos y food trucks', icon:'🚚', types:/kios[ck]|food (truck|park)/ },
    { slug:'rapida', label:'Comida rápida', icon:'🍔', types:/comida rapida|fast food/ },
    { slug:'helados', label:'Heladerías', icon:'🍦', types:/helader|ice cream/ },
    { slug:'fine-dining', label:'Alta cocina', icon:'🍽️', types:/fine dining|alta cocina/ },
    { slug:'vegana', label:'Comida vegana', icon:'🌱', types:/vegan/, name:/\bvegan\b/ },
  ],
  atracciones: [
    { slug:'naturaleza', label:'Naturaleza', icon:'🌿', types:/naturaleza|reserva natural/ },
    { slug:'historia', label:'Sitios históricos', icon:'🏛️', types:/historic|faro/ },
    { slug:'bioluminiscencia', label:'Bahías bioluminiscentes', icon:'✨', types:/bioluminisc/ },
    { slug:'aventura', label:'Aventura', icon:'🧗', types:/aventura/ },
  ],
  alquileres: RENTAL_TYPES.map(({ slug, label, emoji, types, name }) => ({ slug, label, icon: emoji, types, name })),
  canchas: [
    { slug:'publicas', label:'Públicas', icon:'🏛️', types:/public|municipal|parque|comunal|complejo|estadio|recinto/, name:/\b(parque|municipal|comunal|publica|complejo|estadio|recinto)\b/ },
    { slug:'privadas', label:'Privadas para alquilar', icon:'🔑', types:/privad|club|alquiler|academia/, name:/\b(club|academia|privad[ao])\b/ },
    { slug:'padel', label:'Pádel', icon:'🎾', types:/padel/, name:/\bpadel\b/ },
    { slug:'tenis', label:'Tenis', icon:'🎾', types:/tenis|tennis/, name:/\b(tenis|tennis)\b/ },
    { slug:'pickleball', label:'Pickleball', icon:'🏓', types:/pickleball/, name:/\bpickleball\b/ },
    { slug:'baloncesto', label:'Baloncesto', icon:'🏀', types:/baloncesto|basket/, name:/\b(baloncesto|basketball|basket)\b/ },
    { slug:'voleibol', label:'Voleibol', icon:'🏐', types:/voleibol|volley/, name:/\b(voleibol|volleyball|volley)\b/ },
    { slug:'futbol', label:'Fútbol', icon:'⚽', types:/futbol|soccer/, name:/\b(futbol|soccer)\b/ },
    { slug:'beisbol', label:'Béisbol y softbol', icon:'⚾', types:/beisbol|softbol|baseball|softball/, name:/\b(beisbol|softbol|baseball|softball)\b/ },
    { slug:'golf', label:'Golf', icon:'⛳', types:/golf/, name:/\bgolf\b/ },
  ],
  belleza: [
    { slug:'unas', label:'Uñas', icon:'💅', types:/unas|manicur|nails/ },
    { slug:'salones', label:'Salones', icon:'✂️', types:/salon|estilista/ },
    { slug:'spa', label:'Spa', icon:'🧖', types:/\bspa\b/ },
  ],
};

// Optional future types stay visible at the end until a listing explicitly matches.
const future: Record<string, [string,string,RegExp][]> = {
  compras: [['Moda','👕',/moda|ropa|boutique/],['Tecnología','💻',/electronica|tecnologia/],['Centros comerciales','🛍️',/centro comercial|outlet/]],
  eventos: [['Conciertos','🎤',/concierto|sala de conciertos/],['Teatro','🎭',/teatro/],['Recintos','🏟️',/coliseo|estadio|anfiteatro/]],
  playas: [['Balnearios','🏖️',/balneario/],['Parques costeros','🌴',/parque/],['Surf','🏄',/surf/]],
  museos: [['Arte','🎨',/arte/],['Historia','🏛️',/historia/],['Ciencia','🔬',/ciencia/]],
  'vida-nocturna': [['Barras','🍸',/\bbar(s|es)?\b|barra/],['Discotecas','🪩',/discoteca|nightclub/],['Música en vivo','🎶',/musica en vivo/]],
  ofertas: [['Gastronomía','🍽️',/gastronom|restaurante/],['Experiencias','🎟️',/experiencia|tour/]],
  empleos: [['Tiempo completo','💼',/tiempo completo|full.time/],['Tiempo parcial','🕒',/tiempo parcial|part.time/]],
  salud: [['Medicina primaria','🩺',/medicina primaria|atencion primaria|medicina familiar/],['Dental','🦷',/dentista|dental/],['Terapia','🧑‍⚕️',/terapia/]],
  electricista: [['Residencial','🏠',/residencial/],['Comercial','🏢',/comercial/]],
  plomero: [['Reparaciones','🔧',/reparacion|averia/],['Instalaciones','🚰',/instalacion/]],
  contratistas: [['Remodelación','🔨',/remodelacion/],['Construcción','🏗️',/construccion/]],
  jardineria: [['Mantenimiento','🌱',/mantenimiento/],['Paisajismo','🌿',/paisajismo/]],
  'aire-acondicionado': [['Instalación','❄️',/instalacion/],['Mantenimiento','🛠️',/mantenimiento|reparacion/]],
  limpieza: [['Residencial','🏠',/residencial/],['Comercial','🏢',/comercial/]],
  mecanico: [['Talleres','🔧',/mecanico|taller/],['Lavado y detailing','🚘',/car wash|detailing/]],
  fumigacion: [['Residencial','🏠',/residencial/],['Comercial','🏢',/comercial/]],
  abogado: [['Familia','⚖️',/familia/],['Negocios','📄',/corporativo|comercial/]],
  contable: [['Planillas','🧾',/planilla|impuesto/],['Contabilidad comercial','🧮',/comercial|corporativ/]],
  'servicios-digitales': [['Mercadeo','📣',/mercadeo|marketing/],['Diseño y web','💻',/diseno|web/]],
  clases: [['Tutorías','📚',/tutoria/],['Música','🎵',/musica/]],
  barbero: [['Cortes','✂️',/corte/],['Barba','💈',/barba/]],
  barberias: [['Cortes','✂️',/corte/],['Barba','💈',/barba/]],
  realtor: [['Ventas','🏠',/venta/],['Alquileres','🔑',/alquiler/]],
  nanny: [['Por hora','🕒',/por hora/],['Tiempo completo','🧸',/tiempo completo/]],
  masajes: [['Relajación','🧖',/relajacion/],['Deportivos','🏃',/deportivo/]],
  dj: [['Bodas','💍',/boda/],['Fiestas','🎉',/fiesta/]],
  'estudio-musica': [['Grabación','🎙️',/grabacion/],['Producción','🎛️',/produccion/]],
  entrenador: [['Personal','🏋️',/entrenamiento personal/],['Deportivo','🏃',/deportivo/]],
  gimnasios: [['Pesas','🏋️',/pesas|fuerza/],['Clases grupales','🤸',/grupal/]],
  supermercados: [['Mercados locales','🥬',/mercado local/],['Especializados','🛒',/especializado/]],
  farmacias: [['Comunitarias','💊',/independiente|comunitaria/],['Cadenas','🏪',/cadena/]],
  dealers: [['Autos nuevos','🚙',/nuevos/],['Autos usados','🚗',/usados/]],
  botes: [['Alquiler de botes','⛵',/alquiler de botes/],['Kayak','🛶',/kayak/],['Excursiones','🌊',/excursion/]],
  familia: [['Mascotas','🐾',/mascota/],['Parques','🌳',/parque/],['Cine','🎬',/cine/]],
};

const existingIcons: Record<string,string> = {
  bolt:'⚡', droplet:'💧', hammer:'🔨', leaf:'🌿', snow:'❄️', sparkles:'✨',
  wrench:'🔧', bug:'🐜', pulse:'🩺', scale:'⚖️', calculator:'🧮', monitor:'💻',
  book:'📚', scissors:'✂️', home:'🏠', baby:'🧸', hand:'🤲', music:'🎵', mic:'🎙️', dumbbell:'🏋️',
  solar:'☀️', paw:'🐾', camera:'📷', shield:'🛡️', truck:'🚚', phone:'📱', cctv:'📹', lock:'🔒', printer:'🖨️', chef:'👨‍🍳', roller:'🖌️', waves:'🏊', brain:'🧠', care:'🤝', plane:'✈️',
};
const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const slugOf = (s: string) => normalize(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,64);
const generic = new Set(['negocio local','restaurante','alquiler','atraccion','servicio','servicios','vida nocturna','familia','ofertas','empleo','tienda','tiendas']);
const equivalent = (a: string,b: string) => a===b || a+'s'===b || a+'es'===b || b+'s'===a || b+'es'===a;
const autoIcon = (type: string) => {
  const n=normalize(type);
  if (/teatro|concierto|anfiteatro/.test(n)) return '🎭';
  if (/bar|nocturn/.test(n)) return '🍹';
  if (/kayak|bote|velero/.test(n)) return '⛵';
  if (/centro comercial|outlet/.test(n)) return '🛍️';
  if (/museo/.test(n)) return '🏛️';
  if (/balneario|playa/.test(n)) return '🏖️';
  if (/parque/.test(n)) return '🌳';
  if (/cine/.test(n)) return '🎬';
  if (/car wash|detailing/.test(n)) return '🚘';
  return '📍';
};

function groups(category: string, label: string, list: readonly Listing[], services: readonly Service[] = []) {
  const out = new Map<string,{label: string; icon: string; ids: Set<string>}>();
  const serviceMap = new Map(services.map(s=>[s.slug,s]));
  const definitions = rules[category] || (future[category] || []).map(([label,icon,types])=>({slug:slugOf(label),label,icon,types} as Rule));
  const add=(slug:string,name:string,icon:string,id?:string)=>{
    if (!out.has(slug)) out.set(slug,{label:name,icon,ids:new Set()});
    if (id) out.get(slug)!.ids.add(id);
  };
  if (category==='servicios') {
    for (const s of services) add(s.slug,s.label,existingIcons[s.icon] || '🧰');
    for (const r of list) {
      const s=serviceMap.get(r.category);
      if (s) add(s.slug,s.label,existingIcons[s.icon] || '🧰',r.id);
    }
    return out;
  }
  for (const rule of definitions) add(rule.slug,rule.label,rule.icon);
  for (const r of list) {
    const kind = normalize(r.type || '');
    const name = normalize(r.name || '');
    if (category==='alquileres' && r.category!=='alquileres') {
      // Fichas de Botes, Canchas y Salones que también se alquilan: solo entran en su tipo.
      const cross = crossRentalSlugs(r);
      for (const d of definitions) if (cross.includes(d.slug)) add(d.slug,d.label,d.icon,r.id);
      continue;
    }
    // En alquileres el nombre solo decide cuando la ficha no dice qué alquila.
    const useName = category!=='alquileres' || !kind || generic.has(kind) || equivalent(kind,normalize(label));
    const matches = definitions.filter(d=>d.types.test(kind) || (useName && d.name?.test(name)));
    if (matches.length) {
      for (const d of matches) add(d.slug,d.label,d.icon,r.id);
    } else if (kind && !generic.has(kind) && !equivalent(kind,normalize(label))) {
      const slug=slugOf(kind);
      if (slug) add('tipo-'+slug,r.type.trim(),autoIcon(kind),r.id);
    }
  }
  return out;
}

export function getSubcategories(category: string, label: string, list: readonly Listing[], services?: readonly Service[]): Subcategory[] {
  return [...groups(category,label,list,services)].map(([slug,g])=>({slug,label:g.label,icon:g.icon,count:g.ids.size}))
    .sort((a,b)=>b.count-a.count || a.label.localeCompare(b.label,'es'));
}

export function filterSubcategory<T extends Listing>(category:string,label:string,list: T[],selected?:string,services?:readonly Service[]): T[] {
  const found=selected ? groups(category,label,list,services).get(selected) : undefined;
  return found ? list.filter(r=>found.ids.has(r.id)) : list;
}

export function subcategoryHref(path:string, sp:Record<string,string|undefined>, selected?:string) {
  const query = new URLSearchParams();
  for (const [k,v] of Object.entries(sp)) if (v && k!=='p' && k!=='sub') query.set(k,v);
  if (selected) query.set('sub',selected);
  const s=query.toString();
  return s ? path+'?'+s : path;
}
