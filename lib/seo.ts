import type { Metadata } from 'next';
import { publicUrl } from '@/lib/public-sections';

export const SITE_NAME = 'Pichea';
export const SITE_ORIGIN = 'https://picheapp.com';
export const DEFAULT_OG_IMAGE = publicUrl('/og-default.png');
export const DEFAULT_DESCRIPTION =
  'El directorio de Puerto Rico: negocios verificados, servicios, alquileres, eventos y marketplace.';

export function absoluteUrl(pathOrUrl: string | null | undefined): string {
  if (!pathOrUrl) return DEFAULT_OG_IMAGE;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return publicUrl(pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`);
}

export function pageMeta(opts: {
  title: string;
  description?: string | null;
  path: string;
  image?: string | null;
  imageAlt?: string;
  type?: 'website' | 'article';
  publishedTime?: string | null;
  noIndex?: boolean;
}): Metadata {
  const description = (opts.description || DEFAULT_DESCRIPTION).slice(0, 160);
  const url = publicUrl(opts.path);
  const image = absoluteUrl(opts.image || DEFAULT_OG_IMAGE);
  const imageAlt = opts.imageAlt || opts.title;
  return {
    title: opts.title,
    description,
    alternates: { canonical: url },
    robots: opts.noIndex ? { index: false, follow: false } : undefined,
    openGraph: {
      type: opts.type || 'website',
      locale: 'es_PR',
      url,
      siteName: SITE_NAME,
      title: opts.title,
      description,
      images: [{ url: image, alt: imageAlt }],
      ...(opts.publishedTime ? { publishedTime: opts.publishedTime } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: opts.title,
      description,
      images: [{ url: image, alt: imageAlt }],
    },
  };
}

export function jsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function listingSchemaType(category: string, type: string) {
  const cat = category.toLowerCase();
  const kind = type.toLowerCase();
  if (cat === 'restaurantes' || /restaurante|lechonera|cafeter/.test(kind)) return 'Restaurant';
  if (cat === 'playas' || /playa|balneario/.test(kind)) return 'Beach';
  if (cat === 'museos' || /museo/.test(kind)) return 'Museum';
  if (cat === 'atracciones' || /atracci|reserva|faro|sitio hist/.test(kind)) return 'TouristAttraction';
  if (cat === 'hospedaje' || /hotel|hosped/.test(kind)) return 'LodgingBusiness';
  if (cat === 'vida-nocturna' || /bar|discoteca/.test(kind)) return 'BarOrPub';
  return 'LocalBusiness';
}
