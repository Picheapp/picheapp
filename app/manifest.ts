import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Pichea — Encuentra todo en la isla',
    short_name: 'Pichea',
    description: 'El directorio y marketplace de Puerto Rico.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#07182B',
    theme_color: '#07182B',
    lang: 'es',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
