/** Menú "Explorar": categorías agrupadas por industria. Los slugs y nombres salen de lib/data.ts (lo revisa tests/home-portal.test.mjs). */
export type ExploreGroup = { es: string; en: string; links: readonly (readonly [slug: string, label: string])[] };

export const exploreGroups: readonly ExploreGroup[] = [
  { es: 'Comer y salir', en: 'Food & nightlife', links: [
    ['restaurantes', 'Restaurantes'], ['vida-nocturna', 'Vida nocturna'], ['reposterias', 'Reposterías'], ['catering', 'Catering'], ['licorerias', 'Licorerías'], ['supermercados', 'Supermercados'],
  ] },
  { es: 'Turismo y aventura', en: 'Travel & adventure', links: [
    ['playas', 'Playas'], ['atracciones', 'Atracciones'], ['museos', 'Museos'], ['tours', 'Tours'], ['botes', 'Botes'], ['hospedaje', 'Hospedaje'], ['alquileres', 'Alquileres'], ['campings', 'Campings'],
  ] },
  { es: 'Salud y belleza', en: 'Health & beauty', links: [
    ['belleza', 'Belleza'], ['barberias', 'Barberías'], ['gimnasios', 'Gimnasios'], ['masajes', 'Masajes'], ['salud', 'Salud'], ['farmacias', 'Farmacias'], ['hospitales', 'Hospitales'],
  ] },
  { es: 'Hogar y construcción', en: 'Home & construction', links: [
    ['electricista', 'Electricista'], ['plomero', 'Plomero'], ['contratistas', 'Contratistas'], ['aire-acondicionado', 'Aire acond.'], ['energia-solar', 'Energía solar'], ['limpieza', 'Limpieza'], ['ferreterias', 'Ferreterías'],
  ] },
  { es: 'Compras', en: 'Shopping', links: [
    ['compras', 'Compras'], ['ofertas', 'Ofertas'], ['joyerias', 'Joyerías'], ['mueblerias', 'Mueblerías'], ['floristerias', 'Floristerías'], ['celulares', 'Reparación de celulares'],
  ] },
  { es: 'Autos y transporte', en: 'Cars & transport', links: [
    ['mecanico', 'Mecánico'], ['dealers', 'Dealers'], ['gasolineras', 'Gasolineras'], ['taxis', 'Taxis y transporte'], ['mudanzas', 'Mudanzas'],
  ] },
  { es: 'Profesionales', en: 'Professionals', links: [
    ['abogado', 'Abogado'], ['contable', 'Contable'], ['realtor', 'Realtor'], ['seguros', 'Seguros'], ['servicios-digitales', 'Digital'], ['fotografos', 'Fotógrafos y video'],
  ] },
  { es: 'Familia y comunidad', en: 'Family & community', links: [
    ['familia', 'Familia'], ['salones-fiestas', 'Salones y fiestas'], ['canchas', 'Canchas'], ['escuelas-cuidos', 'Escuelas y cuidos'], ['iglesias', 'Iglesias'], ['empleos', 'Empleos'],
  ] },
];
