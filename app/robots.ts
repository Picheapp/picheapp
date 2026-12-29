import type { MetadataRoute } from 'next';
import { publicUrl } from '@/lib/public-sections';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/sistema', '/panel', '/vender', '/perfil', '/mensajes', '/boleto', '/pago'] },
    sitemap: publicUrl('/sitemap.xml'),
  };
}
