import type { MetadataRoute } from 'next';
import { publicUrl } from '@/lib/public-sections';

// Páginas privadas o sin valor para buscadores. Las variantes con filtros (?…) de
// /explorar y /buscar no se rastrean: Google indexa la página base de cada categoría.
const PRIVATE = ['/admin', '/sistema', '/panel', '/vender', '/perfil', '/mensajes', '/boleto', '/pago', '/api/', '/entrar', '/auth/', '/reclamar/', '/reserva/', '/citas/', '/pedido/', '/factura/', '/cupon/'];
const NO_CRAWL = ['/buscar', '/explorar/*?*', '/mapa?*', '/negocios?*'];

// Robots de SEO y de copiado que solo cargan el servidor.
const BLOCKED = ['AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'PetalBot', 'DataForSeoBot', 'BLEXBot', 'serpstatbot', 'Barkrowler', 'MegaIndex', 'ImagesiftBot', 'Timpibot', 'Diffbot', 'omgili'];

// Robots que alimentan los chats de IA (ChatGPT, Claude, Meta AI, Alexa y otros). Leen la página de
// servicios y los dos llms.txt; el resto sigue cerrado para no cargar la base de datos.
// Los de búsqueda en vivo (OAI-SearchBot, PerplexityBot, Claude-SearchBot) siguen las reglas de '*'.
const AI_TRAINING = ['GPTBot', 'ClaudeBot', 'anthropic-ai', 'meta-externalagent', 'Amazonbot', 'CCBot', 'Bytespider'];
const AI_PAGES = ['/llms.txt', '/ai-business', '/ai-business-media/'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: [...PRIVATE, ...NO_CRAWL], crawlDelay: 5 },
      { userAgent: 'Googlebot', allow: '/', disallow: [...PRIVATE, ...NO_CRAWL] },
      { userAgent: AI_TRAINING, allow: AI_PAGES, disallow: '/' },
      { userAgent: BLOCKED, disallow: '/' },
    ],
    sitemap: publicUrl('/sitemap.xml'),
  };
}
