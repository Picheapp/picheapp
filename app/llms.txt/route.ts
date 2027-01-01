import { getListings } from '@/lib/db';
import { categories } from '@/lib/data';
import { getSettings } from '@/lib/auth';
import { directoryLlms } from '@/lib/llms';

export const revalidate = 3600;

/** Resumen en Markdown del directorio para asistentes de IA (ChatGPT, Claude, Perplexity). */
export async function GET() {
  const [listings, st] = await Promise.all([getListings({ mergeDuplicates: true }), getSettings()]);
  const body = directoryLlms({ listings, categories, prices: { pro: Number(st.plan_pro_price), premium: Number(st.plan_premium_price) } });
  return new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
