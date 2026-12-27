// Pichea AI: llamadas a Claude a través del Vercel AI Gateway.
// En Vercel usa el token OIDC del proyecto (header x-vercel-oidc-token); AI_GATEWAY_API_KEY lo reemplaza si existe.
// Modelos por defecto: los "featured" del Token Pass del equipo, que no gastan crédito del AI Gateway.
// Claude (anthropic/...) necesita crédito del AI Gateway: sin crédito el Gateway contesta 402 y Pichea AI no contesta.
// Para volver a Claude, compra crédito y pon PICHEA_AI_MODEL (y PICHEA_AI_VISION_MODEL) en Vercel.
import { headers } from 'next/headers';

export const AI_MODEL = process.env.PICHEA_AI_MODEL || 'zai/glm-5.3';
/** Para mensajes con fotos (GLM solo lee texto). */
export const AI_VISION_MODEL = process.env.PICHEA_AI_VISION_MODEL || 'moonshotai/kimi-k3';
export type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
export type Msg = { role: 'system' | 'user' | 'assistant'; content: string | Part[] };

export async function aiToken(req?: Request): Promise<string> {
  if (process.env.AI_GATEWAY_API_KEY) return process.env.AI_GATEWAY_API_KEY;
  const fromReq = req?.headers.get('x-vercel-oidc-token');
  if (fromReq) return fromReq;
  try {
    const h = await headers();
    const t = h.get('x-vercel-oidc-token');
    if (t) return t;
  } catch {
    /* fuera de una petición */
  }
  return process.env.VERCEL_OIDC_TOKEN || '';
}

export async function aiChat(messages: Msg[], opts: { req?: Request; maxTokens?: number; temperature?: number } = {}): Promise<string | null> {
  const t = await aiToken(opts.req);
  if (!t) return null;
  const hasImage = messages.some((m) => Array.isArray(m.content) && m.content.some((p) => p.type === 'image_url'));
  const model = hasImage ? AI_VISION_MODEL : AI_MODEL;
  try {
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        max_tokens: opts.maxTokens ?? 600,
        temperature: opts.temperature ?? 0.4,
        messages,
        // GLM piensa antes de contestar: poco esfuerzo para que conteste rápido y no gaste los tokens pensando.
        ...(model.startsWith('zai/') ? { reasoning: { effort: 'low', exclude: true } } : {}),
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!r.ok) {
      console.warn('Pichea AI', model, r.status, (await r.text()).slice(0, 300));
      return null;
    }
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    return j.choices?.[0]?.message?.content?.trim() || null;
  } catch (e) {
    console.warn('Pichea AI', e);
    return null;
  }
}

/** Saca el primer objeto JSON de una respuesta. */
export function aiJson<T>(txt: string | null): T | null {
  const m = txt?.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as T;
  } catch {
    return null;
  }
}
