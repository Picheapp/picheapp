import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { aiChat } from '@/lib/ai';

export const maxDuration = 30;

/** GET /api/ai/resumen?id=<negocio>: resumen de las reseñas escrito por IA. Se guarda y se rehace cuando hay reseñas nuevas. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id') || '';
  const db = createAdminClient();
  if (!db || !id || id.length > 100) return NextResponse.json({ summary: null });
  const { data: l } = await db.from('listings').select('name,ai_summary,ai_summary_n').eq('id', id).maybeSingle();
  if (!l) return NextResponse.json({ summary: null });
  const { data: rs } = await db.from('reviews').select('rating,body').eq('listing_id', id).eq('status', 'approved').order('created_at', { ascending: false }).limit(40);
  const reviews = (rs as { rating: number; body: string }[]) || [];
  if (reviews.length < 3) return NextResponse.json({ summary: null });
  if (l.ai_summary && l.ai_summary_n === reviews.length) return NextResponse.json({ summary: l.ai_summary });
  const txt = await aiChat(
    [
      {
        role: 'user',
        content: `Resume en español de Puerto Rico, en 2 o 3 oraciones neutrales, lo que dicen los clientes de "${l.name}": lo que más elogian y lo que critican (si critican algo). No inventes nada que no esté en las reseñas. No uses comillas ni nombres de clientes.\n\nReseñas:\n${reviews.map((r) => `- (${r.rating}★) ${r.body.slice(0, 400)}`).join('\n')}`,
      },
    ],
    { req, maxTokens: 250 },
  );
  if (!txt) return NextResponse.json({ summary: l.ai_summary || null });
  await db.from('listings').update({ ai_summary: txt.slice(0, 800), ai_summary_n: reviews.length }).eq('id', id);
  return NextResponse.json({ summary: txt });
}
