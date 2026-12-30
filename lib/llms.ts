import { areas } from './ai-business-areas.ts';
import { businessBookingPath } from './ai-business-booking.ts';
import { WHATSAPP_NUMBER } from './config.ts';
import { PLAN_PERKS } from './plans.ts';
import { publicUrl } from './public-sections.ts';

const n = WHATSAPP_NUMBER;
export const contactPhone = `+${n[0]} ${n.slice(1, 4)}-${n.slice(4, 7)}-${n.slice(7)}`;

const contact = [
  '## Contacto',
  `- Teléfono y WhatsApp: ${contactPhone}`,
  `- [Escribir por WhatsApp](https://wa.me/${n})`,
];

/** /ai-business/llms.txt: servicios para negocios. */
export function businessLlms() {
  return [
    '# Pichea AI Business',
    '',
    '> Servicios de mercadeo e inteligencia artificial para negocios en Puerto Rico: redes sociales, anuncios en Google y Meta, asistentes virtuales, automatización, Mesa Vision para restaurantes, tarjetas digitales, páginas web y clases de IA.',
    '',
    'Pichea AI Business es parte de Pichea, el directorio y marketplace de Puerto Rico. Los servicios se cotizan según el negocio.',
    '',
    ...contact,
    `- [Reservar una consulta](${publicUrl(businessBookingPath('general'))})`,
    '',
    '## Soluciones',
    ...areas.flatMap((a) => [
      '',
      `### ${a.name} (${a.label})`,
      a.summary,
      ...a.features.map((f) => `- ${f}`),
      `- [Ver ${a.name}](${publicUrl(`/ai-business#${a.id}`)})`,
      `- [Reservar consulta de ${a.name}](${publicUrl(businessBookingPath(a.id))})`,
    ]),
    '',
    '## Más de Pichea',
    `- [Página de Pichea AI Business](${publicUrl('/ai-business')})`,
    `- [Tarjeta digital](${publicUrl('/tarjeta-digital')})`,
    `- [Planes del directorio](${publicUrl('/planes')})`,
    `- [Guía del directorio para asistentes de IA](${publicUrl('/llms.txt')})`,
    '',
  ].join('\n');
}

type Listing = { id: string; name: string; type: string; town: string; about?: string | null };
type Options = {
  listings: Listing[];
  categories: readonly { slug: string; label: string }[];
  prices: { pro: number; premium: number };
};

const price = (value: number) => (Number.isFinite(value) && value > 0 ? `$${value} al mes` : 'precio en la página de planes');

/** /llms.txt: directorio de negocios. */
export function directoryLlms({ listings, categories, prices }: Options) {
  return [
    '# Pichea',
    '',
    '> Directorio y marketplace de Puerto Rico: negocios, restaurantes, servicios, alquileres, eventos y clasificados.',
    '',
    'Pichea ayuda a residentes y visitantes a encontrar qué hacer, dónde comer y a quién contratar en Puerto Rico. Los negocios pueden publicar su perfil gratis. Disponible en la web y como app.',
    '',
    ...contact,
    '',
    '## Secciones',
    `- [Explorar negocios](${publicUrl('/explorar')})`,
    `- [Restaurantes](${publicUrl('/explorar/restaurantes')})`,
    `- [Servicios y cotizaciones](${publicUrl('/tareas')})`,
    `- [Eventos](${publicUrl('/eventos')})`,
    `- [Ofertas](${publicUrl('/ofertas')})`,
    `- [Market](${publicUrl('/market')})`,
    `- [Clasificados](${publicUrl('/clasificados')})`,
    `- [Mapa](${publicUrl('/mapa')})`,
    `- [Prensa](${publicUrl('/prensa')})`,
    '',
    '## Para negocios',
    `- [Publicar un negocio](${publicUrl('/publicar')})`,
    `- [Herramientas para negocios](${publicUrl('/negocios')}): reservas, facturas, cupones, tienda y reseñas`,
    `- [Tarjeta digital](${publicUrl('/tarjeta-digital')}): contacto con QR para compartir`,
    `- [Pichea AI Business](${publicUrl('/ai-business')}): mercadeo, anuncios, automatización e inteligencia artificial. [Detalles](${publicUrl('/ai-business/llms.txt')})`,
    '',
    `## [Planes](${publicUrl('/planes')})`,
    `- Gratis: ${PLAN_PERKS.free.join(', ')}`,
    `- Pro, ${price(prices.pro)}: ${PLAN_PERKS.pro.join(', ')}`,
    `- Premium, ${price(prices.premium)}: ${PLAN_PERKS.premium.join(', ')}`,
    '',
    '## Categorías',
    ...categories.map((c) => `- [${c.label}](${publicUrl(`/explorar/${c.slug}`)})`),
    '',
    '## Negocios',
    ...listings.map((l) => `- [${l.name}](${publicUrl(`/negocio/${encodeURIComponent(l.id)}`)}): ${l.type} en ${l.town}${l.about ? ` — ${l.about.replace(/\s+/g, ' ').slice(0, 140)}` : ''}`),
    '',
  ].join('\n');
}
