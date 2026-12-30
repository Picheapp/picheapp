import type { Metadata } from 'next';
import { WHATSAPP_NUMBER } from '@/lib/config';
import { areas } from '@/lib/ai-business-areas';
import { publicUrl } from '@/lib/public-sections';
import Catalog from './Catalog';
import './business.css';

const title = 'Pichea AI Business | Inteligencia artificial para tu negocio';
const description = 'Mercadeo, anuncios, oficinas virtuales, automatización, Mesa Vision y clases de inteligencia artificial para negocios en Puerto Rico.';

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: publicUrl('/ai-business') },
  openGraph: { title, description, url: 'https://picheapp.com/ai-business',
    images: [{ url: 'https://picheapp.com/ai-business-media/portada.webp', width: 1774, height: 887 }] },
};

const schema = {
  '@context': 'https://schema.org',
  '@type': 'ProfessionalService',
  name: 'Pichea AI Business',
  description,
  url: publicUrl('/ai-business'),
  image: publicUrl('/ai-business-media/portada.webp'),
  telephone: '+' + WHATSAPP_NUMBER,
  areaServed: { '@type': 'Place', name: 'Puerto Rico' },
  parentOrganization: { '@type': 'Organization', name: 'Pichea', url: publicUrl('/') },
  hasOfferCatalog: {
    '@type': 'OfferCatalog', name: 'Soluciones para tu negocio',
    itemListElement: areas.map(a => ({
      '@type': 'Offer',
      itemOffered: { '@type': 'Service', name: `${a.name} · ${a.label}`, description: a.summary, url: publicUrl(`/ai-business#${a.id}`) },
    })),
  },
};

export default function BusinessPage() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
    <Catalog phone={WHATSAPP_NUMBER} />
  </>;
}
