import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { createAdminClient } from '@/lib/supabase/server';
import { aiChat, aiJson, type Part } from '@/lib/ai';
import { EDIT_FIELDS, SELECT_EDIT, cleanValue, photosOf, showValue } from '@/lib/aiEdit';

export const maxDuration = 45;

type Change = { key: string; label: string; before: string; after: string; value: unknown };

/**
 * Pichea AI para negocios: un editor de la página del negocio.
 * - "cambio": el dueño pide un cambio en sus palabras y Pichea AI propone qué campos cambiar. No guarda nada.
 * - "fotos": Pichea AI mira las fotos que ya tiene el negocio y propone la portada y el orden. No guarda nada.
 * No escribe posts, ofertas ni anuncios.
 */
export async function POST(req: Request) {
  const se = await getSession();
  if (!se) return NextResponse.json({ error: 'Entra a tu cuenta para usar Pichea AI.' }, { status: 401 });
  let body: { listing_id?: string; task?: string; input?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Petición inválida.' }, { status: 400 });
  }
  const id = String(body.listing_id || '').slice(0, 100);
  const task = body.task === 'fotos' ? 'fotos' : 'cambio';
  const input = String(body.input || '').trim().slice(0, 1500);
  if (!id) return NextResponse.json({ error: 'Escoge el negocio.' }, { status: 400 });
  if (task === 'cambio' && input.length < 3) return NextResponse.json({ error: 'Dile a Pichea AI qué quieres cambiar.' }, { status: 400 });
  if (!(await canManage(id, se))) return NextResponse.json({ error: 'Ese negocio no es tuyo.' }, { status: 403 });
  const db = createAdminClient();
  const { data: l } = db ? await db.from('listings').select(SELECT_EDIT).eq('id', id).maybeSingle() : { data: null };
  if (!l) return NextResponse.json({ error: 'No encontramos el negocio.' }, { status: 404 });
  const L = l as unknown as Record<string, unknown>;
  if (db && !se.isAdmin) {
    const { data: ok, error } = await db.rpc('usar_cuota', { p_sku: `ai-negocio:${se.user.id}`, p_limite: 60 });
    if (!error && ok === false) return NextResponse.json({ error: 'Llegaste al límite de 60 usos de Pichea AI este mes.' }, { status: 429 });
  }

  if (task === 'fotos') {
    const photos = photosOf(L as { photo_url?: string | null; gallery?: string[] | null });
    if (photos.length < 2) return NextResponse.json({ error: 'Sube al menos 2 fotos para que Pichea AI las ordene.' }, { status: 400 });
    const parts: Part[] = [
      {
        type: 'text',
        text: `Estas son las ${photos.length} fotos del negocio "${String(L.name)}" en Pichea (directorio de Puerto Rico), numeradas desde 0 en el orden en que llegan. Escoge la mejor portada (clara, bien iluminada, que muestre el negocio o su producto principal, sin texto encima si se puede) y ordena el resto de mejor a peor para la galería. Marca como "quitar" solo las que estén borrosas, repetidas o que no tengan que ver con el negocio.\nDevuelve solo JSON: {"orden":[números en el orden nuevo, todos los que no se quitan],"quitar":[números],"nota":"una frase corta en español sobre por qué esa portada"}`,
      },
      ...photos.map((u) => ({ type: 'image_url' as const, image_url: { url: u } })),
    ];
    const r = aiJson<{ orden?: unknown[]; quitar?: unknown[]; nota?: string }>(await aiChat([{ role: 'user', content: parts }], { req, maxTokens: 300, temperature: 0.2 }));
    if (!r || !Array.isArray(r.orden)) return NextResponse.json({ error: 'Pichea AI no pudo ver las fotos ahora mismo. Intenta en un rato.' }, { status: 503 });
    const idx = (a: unknown[] | undefined) => [...new Set((a || []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < photos.length))];
    const remove = idx(r.quitar);
    const order = idx(r.orden).filter((n) => !remove.includes(n));
    for (let n = 0; n < photos.length; n++) if (!order.includes(n) && !remove.includes(n)) order.push(n);
    if (!order.length) return NextResponse.json({ error: 'Pichea AI no pudo ordenar las fotos. Intenta otra vez.' }, { status: 503 });
    return NextResponse.json({ photos: order.map((n) => photos[n]), removed: remove.map((n) => photos[n]), note: String(r.nota || '').slice(0, 200) });
  }

  const current: Record<string, unknown> = {};
  for (const f of EDIT_FIELDS) current[f.key] = f.key === 'about' ? String(L.about || '').slice(0, 1500) : L[f.key] ?? null;
  const prompt = `Eres Pichea AI, el editor de la página de un negocio en Pichea (directorio de Puerto Rico). No escribes posts, anuncios ni ofertas: solo cambias datos de la página.
Campos que puedes cambiar (clave: qué es):
${EDIT_FIELDS.map((f) => `- ${f.key}: ${f.label}${f.key === 'week_hours' ? ' (lista de 7 días empezando en domingo; cada día es ["HH:MM","HH:MM"] o null si cierra)' : ''}`).join('\n')}

Datos actuales (JSON):
${JSON.stringify(current)}

Lo que pide el dueño:
${input}

Reglas:
- Cambia solo lo que el dueño pide. Si pide mejorar o arreglar un texto, usa solo la información que ya está en la página o que el dueño escribió; no inventes servicios, precios, premios, horarios ni datos de contacto.
- Si falta un dato para hacer el cambio (por ejemplo, el número nuevo), no cambies ese campo y explícalo en "nota".
- Escribe en español de Puerto Rico, claro y sin emojis.
Devuelve solo JSON: {"cambios":{"clave":"valor nuevo"},"nota":"una frase corta para el dueño"}`;
  const r = aiJson<{ cambios?: Record<string, unknown>; nota?: string }>(await aiChat([{ role: 'user', content: prompt }], { req, maxTokens: 900, temperature: 0.3 }));
  if (!r) return NextResponse.json({ error: 'Pichea AI no está disponible ahora mismo. Intenta en un rato.' }, { status: 503 });
  const changes: Change[] = [];
  for (const [k, v] of Object.entries(r.cambios || {})) {
    const f = EDIT_FIELDS.find((x) => x.key === k);
    if (!f) continue;
    const value = cleanValue(k, v);
    if (value === undefined) continue;
    const before = showValue(k, L[k]);
    const after = showValue(k, value);
    if (before === after) continue;
    changes.push({ key: k, label: f.label, before, after, value });
  }
  return NextResponse.json({ changes, note: String(r.nota || '').slice(0, 300) });
}
