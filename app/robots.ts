import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/stripe';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/sistema', '/panel', '/vender', '/perfil', '/mensajes', '/boleto', '/pago'] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
