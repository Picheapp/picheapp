import type { Metadata } from 'next';
import { WHATSAPP_NUMBER } from '@/lib/config';
import Catalog from './Catalog';
import './business.css';

const title = 'Pichea AI Business | Inteligencia artificial para tu negocio';
const description = 'Mercadeo, anuncios, oficinas virtuales, automatización, Mesa Vision y clases de inteligencia artificial para negocios en Puerto Rico.';

export const metadata: Metadata = {
  title, description,
  robots: { index: false, follow: false },
  openGraph: { title, description, url: 'https://picheapp.com/ai-business',
    images: [{ url: 'https://picheapp.com/ai-business-media/portada.webp', width: 1774, height: 887 }] },
};

export default function BusinessPage() {
  return <Catalog phone={WHATSAPP_NUMBER} />;
}
