const ORIGIN = 'https://picheapp.com';

export const publicUrl = (path: string) => ORIGIN + path;

export const siteSections = [
  { path: '/explorar/restaurantes', es: 'Restaurantes', en: 'Restaurants', description: 'Dónde comer en Puerto Rico: restaurantes, cafeterías y opciones para reservar.' },
  { path: '/eventos', es: 'Eventos', en: 'Events', description: 'Conciertos, fiestas, ferias y actividades en Puerto Rico, con enlaces oficiales.' },
  { path: '/explorar/alquileres', es: 'Alquileres', en: 'Rentals', description: 'Explora alquileres en Puerto Rico, compara tarifas publicadas y ubícalos en el mapa.' },
  { path: '/ofertas', es: 'Ofertas', en: 'Deals', description: 'Cupones y promociones de negocios en Puerto Rico.' },
  { path: '/noticias', es: 'Pichea Noticias', en: 'Pichea News', description: 'Noticias de Puerto Rico, tendencias y guías de Pichea.' },
  { path: '/prensa', es: 'Prensa', en: 'Press', description: 'Reportajes, entrevistas y comunicados públicos sobre Pichea App.' },
  { path: '/negocios', es: 'Pichea para negocios', en: 'Pichea for Business', description: 'Publica tu negocio en Puerto Rico y administra tu ficha, reservas y catálogo en Pichea.' },
] as const;
