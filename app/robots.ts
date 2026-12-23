import type { MetadataRoute } from 'next';
import { publicUrl } from '@/lib/public-sections';

// Páginas privadas o sin valor para buscadores. Las variantes con filtros (?…) de
// /explorar y /buscar no se rastrean: Google indexa la página base de cada categoría.
const PRIVATE = ['/admin', '/sistema', '/panel', '/vender', '/perfil', '/mensajes', '/boleto', '/pago', '/api/', '/entrar', '/auth/', '/reclamar/', '/reserva/', '/citas/', '/pedido/', '/factura/', '/cupon/'];
const NO_CRAWL = ['/buscar', '/explorar/*?*', '/mapa?*', '/negocios?*'];

// Robots de SEO y de copiado que solo cargan el servidor.
const BLOCKED = ['AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'PetalBot', 'Bytespider', 'DataForSeoBot', 'BLEXBot', 'serpstatbot', 'Barkrowler', 'MegaIndex', 'GPTBot', 'CCBot', 'ClaudeBot', 'meta-externalagent', 'Amazonbot', 'ImagesiftBot', 'Timpibot', 'Diffbot', 'omgili'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: [...PRIVATE, ...NO_CRAWL], crawlDelay: 5 },
      { userAgent: 'Googlebot', allow: '/', disallow: [...PRIVATE, ...NO_CRAWL] },
      { userAgent: BLOCKED, disallow: '/' },
    ],
    sitemap: publicUrl('/sitemap.xml'),
  };
}
