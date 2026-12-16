// Claude (vía Vercel AI Gateway) escribe una descripción original y escoge la categoría de Pichea.
// En Vercel funciona con el token OIDC del proyecto (sin clave aparte); AI_GATEWAY_API_KEY la reemplaza si existe.
import { categories } from '@/lib/data';
import type { Negocio } from '@/lib/buscador/tipos';

const MODELO = process.env.IMPORTER_IA_MODEL || 'anthropic/claude-haiku-5.5';

export type IA = { descripcion: string; categoria_pichea: string; etiquetas: string[] };

export function iaDisponible(): boolean {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL);
}

function token(req?: Request): string {
  return process.env.AI_GATEWAY_API_KEY || req?.headers.get('x-vercel-oidc-token') || process.env.VERCEL_OIDC_TOKEN || '';
}

export async function describir(neg: Negocio, req?: Request): Promise<IA | null> {
  const t = token(req);
  if (!t) return null;
  const cats = categories.map((c) => c.slug).join(', ');
  const datos = {
    nombre: neg.nombre,
    tipo: neg.tipo,
    pueblo: neg.pueblo,
    direccion: neg.direccion,
    horario: neg.horario,
    rango_precio: (neg as { rango_precio?: string }).rango_precio,
    texto_de_su_web: (neg.texto_web || '').slice(0, 3000),
  };
  const prompt = `Eres editor de Pichea, un directorio de negocios de Puerto Rico. Con estos datos de un negocio, escribe en español de Puerto Rico una descripción ORIGINAL de 2 o 3 oraciones (no copies frases de su web, no inventes premios, precios ni datos que no estén aquí; no menciones de dónde salieron los datos). Escoge la categoría de Pichea que mejor le queda entre: ${cats}. Da hasta 5 etiquetas cortas en minúscula.
Responde SOLO con JSON: {"descripcion": "...", "categoria_pichea": "...", "etiquetas": ["..."]}

Datos: ${JSON.stringify(datos)}`;
  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODELO, max_tokens: 400, temperature: 0.4, messages: [{ role: 'user', content: prompt }] }),
      signal: AbortSignal.timeout(25000),
    });
    if (!r.ok) {
      console.warn('IA importer', r.status, (await r.text()).slice(0, 300));
      return null;
    }
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    const txt = j.choices?.[0]?.message?.content || '';
    const m = txt.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const o = JSON.parse(m[0]) as Partial<IA>;
    const cat = categories.some((c) => c.slug === o.categoria_pichea) ? String(o.categoria_pichea) : '';
    return {
      descripcion: String(o.descripcion || '').slice(0, 600),
      categoria_pichea: cat,
      etiquetas: Array.isArray(o.etiquetas) ? o.etiquetas.map(String).slice(0, 5) : [],
    };
  } catch (e) {
    console.warn('IA importer', e);
    return null;
  }
}
