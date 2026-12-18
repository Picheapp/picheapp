export type EditorialPhoto = {
  path: string; caption: string; author: string; source: string; license: string; licenseUrl: string;
};
const poncePlaza: EditorialPhoto = {
  path:'/cartelera-photos/plaza-las-delicias.jpg', caption:'Foto de Plaza Las Delicias, Ponce',
  author:'Diego Tirira', source:'https://commons.wikimedia.org/wiki/File:Plaza_Las_Delicias,_Ponce,_Puerto_Rico_(16639979983).jpg',
  license:'CC BY-SA 2.0', licenseUrl:'https://creativecommons.org/licenses/by-sa/2.0/',
};
export const editorialPhotos: Record<string, EditorialPhoto> = {
  'fieston-navideno-ponceno-2026': poncePlaza,
  'carnaval-de-ponce-2027': poncePlaza,
  'caribbean-tenors-navidad-mayaguez-2027': {
    path:'/cartelera-photos/teatro-yaguez.jpg', caption:'Foto del Teatro Yagüez, no de la presentación',
    author:'Todd Van Hoosear', source:'https://commons.wikimedia.org/wiki/File:Teatro_Yag%C3%BCez_-_Mayag%C3%BCez_Puerto_Rico.jpg',
    license:'CC BY-SA 2.0', licenseUrl:'https://creativecommons.org/licenses/by-sa/2.0/',
  },
  'puerto-rico-pizza-beer-fest-2027': {
    path:'/cartelera-photos/parque-ciencias.jpg', caption:'Foto de El Pueblito de Torito, Parque de las Ciencias; no es del festival',
    author:'Arturo Donate', source:'https://commons.wikimedia.org/wiki/File:Model_of_a_city_at_a_recreational_park_in_Bayam%C3%B3n,_Puerto_Rico.jpg',
    license:'CC BY 2.0', licenseUrl:'https://creativecommons.org/licenses/by/2.0/',
  },
  'fiestas-de-la-calle-san-sebastian-2027': {
    path: '/cartelera-photos/sanse.jpg', caption: 'Foto de archivo de las Fiestas de la Calle San Sebastián, 2009',
    author: 'David Trawin', source: 'https://commons.wikimedia.org/wiki/File:Fiestas_de_la_Calle_San_Sebasti%C3%A1n,_San_Juan,_Puerto_Rico.jpg',
    license: 'CC BY-SA 2.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/',
  },
  'puerto-rico-jazz-jam-2027': {
    path: '/cartelera-photos/bellas-artes.jpg', caption: 'Foto del Centro de Bellas Artes, no del concierto',
    author: 'Jmoliver', source: 'https://commons.wikimedia.org/wiki/File:Centro_de_Bellas_Artes_Luis_Ferre.jpg',
    license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
  },
  'vegan-paradise-fest-2027': {
    path: '/cartelera-photos/convenciones.jpg', caption: 'Foto del Centro de Convenciones, no del festival',
    author: 'David (bootbearwdc)', source: 'https://commons.wikimedia.org/wiki/File:Puerto_Rico_Convention_Center.jpg',
    license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
  },
};
