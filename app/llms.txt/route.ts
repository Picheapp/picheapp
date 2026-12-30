import { getListings } from '@/lib/db';
import { categories } from '@/lib/data';
import { siteUrl } from '@/lib/stripe';

export const revalidate = 3600;

/** Resumen en Markdown para asistentes de IA (ChatGPT, Claude, Perplexity). */
export async function GET() {
  const base = siteUrl();
  const listings = await getListings({ mergeDuplicates: true });
  const lines = [
    '# Pichea',
    '',
    '> Directorio y marketplace de Puerto Rico: negocios verificados, servicios, alquileres, eventos y clasificados.',
    '',
    '## Secciones',
    `- [Explorar negocios](${base}/explorar)`,
    `- [Clasificados](${base}/clasificados)`,
    `- [Servicios y cotizaciones](${base}/tareas)`,
    `- [Eventos](${base}/eventos)`,
    `- [Mapa](${base}/mapa)`,
    '',
    '## Categorías',
    ...categories.map((c) => `- [${c.label}](${base}/explorar/${c.slug})`),
    '',
    '## Negocios',
    ...listings.map((l) => `- [${l.name}](${base}/negocio/${l.id}): ${l.type} en ${l.town}${l.about ? ` — ${l.about.replace(/\s+/g, ' ').slice(0, 140)}` : ''}`),
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
