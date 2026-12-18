import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { createAdminClient } from '@/lib/supabase/server';
import { aiChat } from '@/lib/ai';

export const maxDuration = 30;

const TASKS: Record<string, { label: string; prompt: (name: string, about: string, input: string) => string }> = {
  post: {
    label: 'Post para redes',
    prompt: (n, a, i) =>
      `Escribe un post para Instagram y Facebook del negocio "${n}" en Puerto Rico. Sobre el negocio: ${a || 'sin descripción'}. Tema del post: ${i || 'invitar a visitar el negocio esta semana'}.\nDevuelve: el texto del post (máximo 90 palabras, tono cercano y boricua, 1 o 2 emojis), una línea en blanco y 5 hashtags. No inventes precios, horarios ni ofertas que no estén en el tema.`,
  },
  oferta: {
    label: 'Oferta o cupón',
    prompt: (n, a, i) =>
      `Escribe una oferta corta para el negocio "${n}" en Puerto Rico. Sobre el negocio: ${a || 'sin descripción'}. Detalles que dio el dueño: ${i || 'ninguno'}.\nDevuelve 3 líneas: 1) Título de la oferta (máximo 8 palabras). 2) Descripción (máximo 30 palabras). 3) Un código de cupón en mayúsculas sin espacios. Usa solo el descuento y las condiciones que dio el dueño; si no dio ninguno, deja "[descuento]" para que lo complete.`,
  },
  respuesta: {
    label: 'Respuesta a una reseña',
    prompt: (n, _a, i) =>
      `Eres el dueño de "${n}" en Puerto Rico. Escribe una respuesta pública, amable y profesional (máximo 70 palabras) a esta reseña de un cliente. Si es negativa, agradece, pide disculpas sin admitir culpa legal e invita a escribir en privado. No inventes datos.\n\nReseña:\n${i}`,
  },
  descripcion: {
    label: 'Descripción del negocio',
    prompt: (n, a, i) =>
      `Mejora la descripción del negocio "${n}" para su perfil en Pichea (directorio de Puerto Rico). Descripción actual: ${a || 'ninguna'}. Datos que añade el dueño: ${i || 'ninguno'}.\nDevuelve solo la descripción nueva, de 60 a 110 palabras, en español de Puerto Rico, sin inventar servicios, precios ni premios.`,
  },
};

/** Pichea AI para negocios: posts, ofertas, respuestas a reseñas y descripción. Solo para quien administra el negocio. */
export async function POST(req: Request) {
  const se = await getSession();
  if (!se) return NextResponse.json({ error: 'Entra a tu cuenta para usar Pichea AI.' }, { status: 401 });
  let body: { listing_id?: string; task?: string; input?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 });
  }
  const task = TASKS[body.task || ''];
  const id = String(body.listing_id || '').slice(0, 100);
  const input = String(body.input || '').trim().slice(0, 1500);
  if (!task || !id) return NextResponse.json({ error: 'Falta escoger el negocio o lo que quieres crear.' }, { status: 400 });
  if (body.task === 'respuesta' && input.length < 3) return NextResponse.json({ error: 'Pega la reseña que quieres contestar.' }, { status: 400 });
  if (!(await canManage(id, se))) return NextResponse.json({ error: 'Ese negocio no es tuyo.' }, { status: 403 });
  const db = createAdminClient();
  const { data: l } = db ? await db.from('listings').select('name,about').eq('id', id).maybeSingle() : { data: null };
  if (!l) return NextResponse.json({ error: 'No encontramos el negocio.' }, { status: 404 });
  if (db && !se.isAdmin) {
    const { data: ok, error } = await db.rpc('usar_cuota', { p_sku: `ai-negocio:${se.user.id}`, p_limite: 60 });
    if (!error && ok === false) return NextResponse.json({ error: 'Llegaste al límite de 60 textos de Pichea AI este mes.' }, { status: 429 });
  }
  const txt = await aiChat([{ role: 'user', content: task.prompt(String(l.name), String(l.about || '').slice(0, 800), input) }], { req, maxTokens: 400, temperature: 0.7 });
  if (!txt) return NextResponse.json({ error: 'Pichea AI no está disponible ahora mismo. Intenta en un rato.' }, { status: 503 });
  return NextResponse.json({ text: txt });
}
