import { NextResponse } from 'next/server';
import { aiChat, type Msg } from '@/lib/ai';
import { getListings } from '@/lib/db';
import { createAdminClient } from '@/lib/supabase/server';
import { categories } from '@/lib/data';

export const maxDuration = 30;

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** POST { messages }: Pichea AI contesta usando negocios y eventos reales del directorio. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { messages?: Msg[] };
  const msgs = (b.messages || []).filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string').slice(-10).map((m) => ({ role: m.role, content: String(m.content).slice(0, 1500) }));
  const last = [...msgs].reverse().find((m) => m.role === 'user')?.content || '';
  if (!last) return NextResponse.json({ reply: '¿Qué estás buscando?' });

  // Contexto: negocios que casan con lo que pregunta (por palabras y categoría), más próximos eventos.
  const words = norm(last).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 3).slice(0, 6);
  const all = await getListings({ mergeDuplicates: true });
  const cat = categories.find((c) => words.some((w) => norm(c.label).startsWith(w.slice(0, 5)) || c.slug.startsWith(w.slice(0, 5))));
  const scored = all
    .map((l) => {
      const hay = norm(`${l.name} ${l.type} ${l.town} ${l.category} ${l.about || ''}`);
      return { l, s: words.reduce((n, w) => n + (hay.includes(w) ? 1 : 0), 0) + (cat && l.category === cat.slug ? 2 : 0) };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 15)
    .map(({ l }) => `- ${l.name} (${l.type}, ${l.town}) → /negocio/${l.id}`);
  const db = createAdminClient();
  let evs: string[] = [];
  if (db) {
    const { data } = await db.from('events').select('id,title,starts_at,town,price').eq('status', 'approved').gte('starts_at', new Date().toISOString()).order('starts_at').limit(8);
    evs = ((data as { id: string; title: string; starts_at: string; town: string | null; price: number }[]) || []).map((e) => `- ${e.title} (${e.starts_at.slice(0, 10)}, ${e.town || 'PR'}, ${Number(e.price) > 0 ? `$${e.price}` : 'gratis'}) → /eventos/${e.id}`);
  }
  const system = `Eres Pichea AI, el asistente de Pichea (picheapp.com), el directorio y marketplace de Puerto Rico. Contesta en el idioma del usuario (normalmente español de PR), corto, amable y útil. Recomienda SOLO negocios y eventos de las listas de abajo e incluye su enlace tal cual (ej. /negocio/abc). Si no hay nada que encaje, dilo y sugiere buscar en /buscar, publicar una solicitud en /tareas/nueva o ver /clasificados. No inventes teléfonos, precios ni horarios.

Negocios relacionados:
${scored.join('\n') || '(ninguno encontrado)'}

Próximos eventos:
${evs.join('\n') || '(ninguno)'}`;
  const reply = await aiChat([{ role: 'system', content: system }, ...msgs], { req, maxTokens: 500, temperature: 0.5 });
  return NextResponse.json({ reply: reply || 'Ahora mismo no puedo contestar. Prueba el buscador: /buscar' });
}
