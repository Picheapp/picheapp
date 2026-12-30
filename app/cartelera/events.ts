import { seasonalEvents } from './seasonal-events';
import { supplementalEvents } from './supplemental-events';

// Editorial source of truth. Recheck the official URL before editing dates or status.
export type EditorialEvent = {
  poster?: string; point?: [number, number];
  slug: string; title: string; category: string; art: 'fiesta' | 'jazz' | 'gaming' | 'verde';
  date: string; startsAt: string; endsAt: string; time?: string; venue: string; town: string; source: string; url: string; summary: string;
};

export const events: EditorialEvent[] = [
  {
    point: [18.4676, -66.11632],
    slug: 'fiestas-de-la-calle-san-sebastian-2027', startsAt: '2027-01-21T00:00:00-04:00', title: 'Fiestas de la Calle San Sebastián',
    category: 'Cultura', art: 'fiesta', date: '21 al 24 de enero de 2027', endsAt: '2027-01-25T00:00:00-04:00',
    venue: 'Viejo San Juan', town: 'San Juan', source: 'Discover Puerto Rico',
    url: 'https://www.discoverpuertorico.com/es/event/fiestas-de-la-calle-san-sebastian/1690',
    summary: 'El Viejo San Juan despide la temporada navideña con música en vivo, artesanías y actividades en sus calles y plazas.',
  },
  {
    poster: "/cartelera-photos/puerto-rico-jazz-jam-2027.webp",
    point: [18.4475,-66.0692],
    slug: 'puerto-rico-jazz-jam-2027', startsAt: '2027-01-30T20:00:00-04:00', title: 'Puerto Rico Jazz Jam 2027',
    category: 'Música', art: 'jazz', date: '30 de enero de 2027', endsAt: '2027-01-31T00:00:00-04:00', time: '8:00 p. m.',
    venue: 'Sala René Marqués, Centro de Bellas Artes Luis A. Ferré', town: 'San Juan', source: 'Ticketera',
    url: 'https://www.ticketera.com/events/puerto-rico-jazz-jam-2027',
    summary: 'Una noche de jazz en Santurce con Eric Figueroa rindiendo tributo a Noro Morales y un cierre de Glenn Monroig y Humberto Ramírez con temas de Armando Manzanero.',
  },
  {
    poster: "/cartelera-photos/winter-clash-2027.webp",
    point: [18.414757,-66.07195],
    slug: 'winter-clash-2027', startsAt: '2027-02-27T10:00:00-04:00', title: 'Winter Clash 2027',
    category: 'Juegos y lucha libre', art: 'gaming', date: '27 de febrero de 2027', endsAt: '2027-02-28T00:00:00-04:00', time: '10:00 a. m.',
    venue: 'Coliseíto Pedrín Zorrilla', town: 'San Juan', source: 'PRticket',
    url: 'https://boletos.prticket.com/events/es/winterclash2027',
    summary: 'Torneos de videojuegos y cartas coleccionables comparten el programa con exhibiciones de lucha libre puertorriqueña y actividades para el público.',
  },
  {
    poster: "/cartelera-photos/vegan-paradise-fest-2027.webp",
    point: [18.4533,-66.09253],
    slug: 'vegan-paradise-fest-2027', startsAt: '2027-03-07T10:00:00-04:00', title: 'Vegan Paradise Fest',
    category: 'Gastronomía', art: 'verde', date: '7 de marzo de 2027', endsAt: '2027-03-08T00:00:00-04:00', time: '10:00 a. m.',
    venue: 'Centro de Convenciones de Puerto Rico', town: 'San Juan', source: 'PRticket',
    url: 'https://boletos.prticket.com/events/es/vegan-paradise',
    summary: 'Un día para probar comida a base de plantas, ver demostraciones de cocina y recorrer un mercado de productos veganos.',
  },
  ...supplementalEvents,
  ...seasonalEvents,
];

// When no official end time is published, archive at midnight after the final local event day.
export function isUpcoming(event: EditorialEvent, now = Date.now()): boolean {
  return Date.parse(event.endsAt) > now;
}
