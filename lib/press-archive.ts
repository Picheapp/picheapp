export type PressKind = 'video' | 'articulo' | 'audio' | 'mencion' | 'comunicado';

type PressItem = {
  id: string;
  outlet: string;
  kind: PressKind;
  date: string;
  title: string;
  summary: string;
  url: string;
  logo?: string;
  photo?: string;
  photoCredit?: string;
};

export const pressArchive: readonly PressItem[] = [
  {
    id: 'sandra-me-dijo-2024',
    outlet: 'Sandra Me Dijo',
    kind: 'mencion',
    date: '2024-07-23',
    title: 'Pichea TV en el repaso de titulares del día',
    summary: 'El boletín de Sandra Rodríguez Cotto incluyó el anuncio de Pichea TV en su repaso de prensa de negocios.',
    url: 'https://sandrarodriguezcotto.substack.com/p/sandra-me-dijo-martes-23-julio-2024',
  },
  {
    id: 'metro-2022',
    outlet: 'Metro Puerto Rico',
    logo: '/prensa/metro-pr.svg',
    kind: 'articulo',
    date: '2022-07-13',
    title: 'Pichea App lanza su directorio de servicios y comercios',
    summary: 'Metro cuenta por qué se creó la app y cómo buscaba conectar a las familias de Puerto Rico con profesionales y negocios cercanos.',
    url: 'https://www.metro.pr/noticias/2022/07/13/lanzan-pichea-app-para-facilitarle-la-vida-a-los-boricuas',
  },
  {
    id: 'enfoque-juventud-233',
    outlet: 'Enfoque Juventud',
    logo: '/prensa/enfoque-juventud.jpg',
    kind: 'audio',
    date: '2022-05-31',
    title: 'Entrevista a John Paul Mestre sobre el origen de Pichea',
    summary: 'En el episodio 233, el fundador explica cómo la plataforma ayuda a negocios locales a dar a conocer sus productos y servicios.',
    url: 'https://www.ivoox.com/en/233-entrevista-a-john-paul-mestre-creador-audios-mp3_rf_92019379_1.html',
  },
  {
    id: 'telemundo-pr-2329813',
    outlet: 'Telemundo Puerto Rico',
    kind: 'video',
    date: '2022-04-24',
    title: 'La app boricua que da visibilidad a los pequeños comercios',
    summary: 'El reportaje presenta Pichea App y su propósito de ayudar a que más personas descubran los pequeños negocios de Puerto Rico.',
    url: 'https://www.telemundopr.com/video/noticias/puerto-rico/boricua-crea-aplicacion-para-darle-mayor-exposicion-a-los-pequenos-comerciantes/2329813/',
    logo: '/prensa/telemundo-pr.png',
    photo: '/prensa/telemundo-pichea.jpg',
    photoCredit: 'Telemundo Puerto Rico',
  },
  {
    id: 'pichea-tv-comunicado-2024',
    outlet: 'Pichea LLC',
    logo: '/logo-192.png',
    kind: 'comunicado',
    date: '2024-02-27',
    title: 'Pichea LLC anuncia la incorporación de Pichea TV',
    summary: 'El comunicado presenta la expansión hacia series, podcasts y otros contenidos de productores locales. Distribuido por EIN Presswire.',
    url: 'https://0e190a550a8c4c8c4b93-fcd009c875a5577fd4fe2f5b7e3bf4eb.ssl.cf2.rackcdn.com/EINPresswire-691558637-pichea-app-entre-l-deres-en-el-mercado-de-aplicaciones-en-puerto-rico-ahora-con-pichea-tv-2.pdf#page=1',
  },
];
