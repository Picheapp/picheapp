import { commons, commonsPage } from './data';

/** Fotos reales de Puerto Rico para el inicio. Cada una lleva su crédito al pie de la página. */
export type HomePhoto = { src: string; what: string; credit: string; author?: string };
const wiki = (file: string, what: string, width: number): HomePhoto => ({ src: commons(file, width), what, credit: commonsPage(file) });

export const heroPhotos = {
  sanJuan: wiki('The_Colors_of_Old_San_Juan_(28488284470).jpg', 'Viejo San Juan', 1920),
  playa: wiki('Flamenco_Beach,_Culebra_Island,_Puerto_Rico.jpg', 'Playa Flamenco, Culebra', 1920),
  comida: wiki('Mofongo_puertoriqueño.jpg', 'Mofongo puertorriqueño', 1920),
  cueva: wiki('Cueva_Ventana_y_Río_Grande_de_Arecibo_en_Puerto_Rico.jpg', 'Cueva Ventana, Arecibo', 1920),
};

export const homeCategories: { slug: string; label: string; href: string; photo: HomePhoto }[] = [
  { slug: 'restaurantes', label: 'Restaurantes', href: '/explorar/restaurantes', photo: wiki('Mofongo_puertoriqueño.jpg', 'Mofongo puertorriqueño', 960) },
  { slug: 'atracciones', label: 'Atracciones', href: '/explorar/atracciones', photo: wiki('La_Mina_Falls,_El_Yunque_National_Forest.jpg', 'Cascada La Mina, El Yunque', 960) },
  { slug: 'eventos', label: 'Eventos', href: '/eventos', photo: wiki('Buscabulla_en_el_Anfiteatro_Tito_Puente,_el_27_de_septiembre_de_2025.jpg', 'Concierto en el Anfiteatro Tito Puente', 960) },
  { slug: 'alquileres', label: 'Alquileres', href: '/explorar/alquileres', photo: wiki('Colourful_colonial-era_houses_and_cobblestone_streets_-_Old_San_Juan_2021-08-08_17-16-48_1.jpg', 'Casas del Viejo San Juan', 960) },
  { slug: 'playas', label: 'Playas', href: '/explorar/playas', photo: wiki('Playa_Buyé,_Cabo_Rojo.jpg', 'Playa Buyé, Cabo Rojo', 960) },
  { slug: 'museos', label: 'Museos', href: '/explorar/museos', photo: wiki('Parque_de_Bombas_-_Ponce_Puerto_Rico.jpg', 'Parque de Bombas, Ponce', 960) },
  { slug: 'compras', label: 'Compras', href: '/explorar/compras', photo: wiki('Plaza_Carolina_interior.jpg', 'Plaza Carolina', 960) },
  { slug: 'vida-nocturna', label: 'Vida nocturna', href: '/explorar/vida-nocturna', photo: {
    src: '/cartelera-photos/convenciones.jpg', what: 'Distrito de Convenciones de noche', author: 'David (bootbearwdc), CC BY 2.0',
    credit: 'https://commons.wikimedia.org/wiki/File:Puerto_Rico_Convention_Center.jpg',
  } },
];

export const homePhotoCredits = [...new Map([...Object.values(heroPhotos), ...homeCategories.map((c) => c.photo)].map((p) => [p.credit, p])).values()];
