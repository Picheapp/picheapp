import { categories, commons } from '@/lib/data';

export type Promo = { kicker: string; title: string; sub: string; cta: string; href: string; img: string | null };
const IMG = {
  sanjuan: commons('The_Colors_of_Old_San_Juan_(28488284470).jpg', 1400), playa: commons('Flamenco_Beach,_Culebra_Island,_Puerto_Rico.jpg', 1400),
  mofongo: commons('Mofongo_puertoriqueño.jpg', 1400), cueva: commons('Cueva_Ventana_y_Río_Grande_de_Arecibo_en_Puerto_Rico.jpg', 1400),
  calle: commons('Calle_Fortaleza_with_umbrellas_in_Old_San_Juan,_Puerto_Rico.jpg', 1400), teatro: '/cartelera-photos/bellas-artes.jpg', negocio: '/planes/pichea-planes-storefront.webp', tarjeta: '/tarjeta-digital/banner.jpg',
};
const p = (kicker: string, title: string, sub: string, cta: string, href: string, img: string | null): Promo => ({ kicker, title, sub, cta, href, img });
const comer = p('Restaurantes', 'Mofongo, lechón y más sabor boricua', 'Restaurantes y lugares verificados en toda la isla.', 'Ver restaurantes', '/explorar/restaurantes', IMG.mofongo);
const eventos = p('Eventos', '¿Tienes un evento? Vende tus boletos aquí', 'Boletos con código QR y check-in en la puerta.', 'Crear evento', '/panel/evento', IMG.calle);
const market = p('Market', 'Vende lo que ya no usas', 'Publica gratis y chatea dentro de Pichea.', 'Publicar anuncio', '/vender/nuevo', null);
const negocio = p('Para negocios', 'Destaca tu negocio en Pichea', 'Sal primero en el inicio y en la búsqueda.', 'Ver planes', '/planes', IMG.negocio);
const publica = p('Para negocios', '¿Tienes un negocio? Publícalo gratis', 'Tu página, tus ventas y tus clientes en un solo panel.', 'Publicar negocio', '/publicar', IMG.negocio);
const tarjeta = p('Tarjeta digital', 'Tu negocio completo en un solo enlace', 'Tus citas, tu WhatsApp y tus redes, con código QR.', 'Quiero mi tarjeta', '/tarjeta-digital', IMG.tarjeta);
const categorias: Record<string, Promo> = {
  restaurantes: p('Restaurantes', '¿Tienes un restaurante? Sal aquí', 'Publica tu menú, tu horario y tus fotos.', 'Publicar restaurante', '/publicar', IMG.mofongo),
  eventos,
  playas: p('Playas', 'Arma tu día de playa', 'Escoge la playa y qué hacer cerca.', 'Ver el mapa', '/mapa', IMG.playa),
  atracciones: p('Atracciones', 'Sal a conocer la isla', 'Cuevas, ríos y lugares para ir este fin de semana.', 'Ver ideas', '/fin-de-semana', IMG.cueva),
  ofertas: p('Ofertas', '¿Tienes una oferta? Que la vean', 'Publica tus cupones en Pichea.', 'Publicar oferta', '/panel', null),
};
const secciones: Record<string, Promo> = {
  'tarjeta-digital': { ...tarjeta, title: 'Tu tarjeta, con tus fotos y tus colores', href: '#inscribirme' }, links: tarjeta, citas: tarjeta, 'booking-pro': tarjeta,
  market, vender: market, clasificados: market,
  tareas: p('Servicios', 'Pide cotizaciones gratis', 'Profesionales de la isla te contestan rápido.', 'Pedir un servicio', '/tareas/nueva', null),
  tv: p('Pichea TV', '¿Quieres salir en Pichea TV?', 'Entrevistamos a los negocios de Puerto Rico.', 'Ver planes', '/planes', '/prensa/telemundo-pichea.jpg'),
  noticias: p('Noticias', '¿Tienes una noticia de tu pueblo?', 'Escríbele al equipo de Pichea.', 'Escribir', '/support', IMG.sanjuan),
  eventos, 'fin-de-semana': eventos,
  cartelera: p('Cartelera', 'Anuncia tu función en Pichea', 'Teatro, música y comedia en toda la isla.', 'Crear evento', '/panel/evento', IMG.teatro),
  ofertas: categorias.ofertas, negocios: negocio, planes: negocio, publicar: negocio, reclamar: negocio, 'constructor-anuncios': negocio, prensa: publica, perfil: publica, negocio: publica, comparar: publica,
  mapa: categorias.atracciones, pueblo: categorias.atracciones, radar: categorias.atracciones,
  trip: p('Tu viaje', 'Las mejores playas de Puerto Rico', 'Añade una a tu ruta.', 'Ver playas', '/explorar/playas', IMG.playa),
};
/** Mensaje de Pichea sobre lo mismo que trata la página. */
export function promoFor(path: string): Promo {
  const [, s = '', slug = ''] = path.split('/');
  if (s === 'guias') return slug.startsWith('eventos') ? eventos : comer;
  if (s !== 'explorar' || !slug) return secciones[s] ?? publica;
  const c = categories.find(x => x.slug === slug);
  if (categorias[slug] || !c) return categorias[slug] ?? publica;
  return c.section === 'servicios' ? p(c.label, '¿Buscas ' + c.label.toLowerCase() + '? Pide cotizaciones', 'Escribe lo que necesitas y te contestan.', 'Pedir un servicio', '/tareas/nueva', c.photo ?? null)
    : p(c.label, '¿Tu negocio va en ' + c.label.toLowerCase() + '? Publícalo gratis', 'Que te encuentren los que ya están buscando.', 'Publicar negocio', '/publicar', c.photo ?? null);
}
/** Páginas que solo llevan su propio mensaje, sin anuncios de otros negocios. */
export const onlyOwn = (path: string) => path.split('/')[1] === 'tarjeta-digital';
