import { NextResponse } from 'next/server';
import { runNewsBot } from '@/lib/news';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

/** Bot de noticias diario (Vercel Cron). Necesita la variable CRON_SECRET; las noticias entran como pendientes. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return NextResponse.json({ ok: false }, { status: 401 });
  const r = await runNewsBot();
  return NextResponse.json({ ok: true, created: r.created, skipped: r.skipped, discarded: r.aiFailed, feeds: r.feeds.map((f) => ({ host: new URL(f.url).hostname, items: f.items, error: f.error })) });
}
