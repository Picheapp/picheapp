import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { exhausted } from '@/lib/adFormats';

const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const ok = (id: string | null) => Boolean(id && /^[0-9a-f-]{36}$/i.test(id));
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|monitor|headless/i;
const digits = (v: unknown) => String(v || '').replace(/\D/g, '');

type Row = { id: string; listing_id: string; owner_id: string; headline: string; status: string; budget: number; views: number; clicks: number; model?: string | null; rate?: number | null; wa_clicks?: number | null; leads?: number | null };

async function load(db: NonNullable<ReturnType<typeof createAdminClient>>, id: string) {
  const base = 'id,listing_id,owner_id,headline,status,budget,views,clicks';
  let { data, error } = await db.from('ad_campaigns').select(`${base},model,rate,wa_clicks,leads`).eq('id', id).maybeSingle();
  if (error) ({ data } = await db.from('ad_campaigns').select(base).eq('id', id).maybeSingle());
  return data as Row | null;
}

/** Suma uno al contador y cierra la campaña si ya usó todo su presupuesto. */
async function bump(db: NonNullable<ReturnType<typeof createAdminClient>>, a: Row, field: 'views' | 'clicks' | 'wa_clicks', extra: Partial<Row> = {}) {
  const next = { ...a, ...extra, [field]: (Number(a[field]) || 0) + 1 } as Row;
  const patch: Record<string, unknown> = { [field]: next[field], ...extra };
  if (a.status === 'active' && exhausted(next)) {
    patch.status = 'ended';
    await db.from('notifications').insert({ user_id: a.owner_id, text: `Tu anuncio "${a.headline}" usó todo su presupuesto y terminó`, href: '/panel/anuncios' });
    const { pushToUsers } = await import('@/lib/push');
    await pushToUsers([a.owner_id as string], { title: 'Tus anuncios', body: `Tu anuncio "${a.headline}" usó todo su presupuesto y terminó`, url: '/panel/anuncios' });
  }
  await db.from('ad_campaigns').update(patch).eq('id', a.id);
}

/**
 * /api/ad?v=<id> cuenta una vista (pixel).
 * /api/ad?c=<id> cuenta un clic y lleva al negocio.
 * /api/ad?w=<id> cuenta un clic de WhatsApp y abre el WhatsApp del negocio.
 * /api/ad?l=<id> cuenta un clic y abre el formulario para dejar los datos (pago por cliente).
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const v = u.searchParams.get('v');
  const cl = u.searchParams.get('c');
  const w = u.searchParams.get('w');
  const l = u.searchParams.get('l');
  const db = createAdminClient();
  const isBot = BOT.test(req.headers.get('user-agent') || '');
  if (ok(v)) {
    if (db && !isBot) {
      const a = await load(db, v!);
      if (a && a.status === 'active') await bump(db, a, 'views');
    }
    return new NextResponse(PIXEL, { headers: { 'content-type': 'image/gif', 'cache-control': 'no-store' } });
  }
  if (ok(cl) && db) {
    const a = await load(db, cl!);
    if (a) {
      if (!isBot && a.status === 'active') await bump(db, a, 'clicks');
      return NextResponse.redirect(new URL(`/negocio/${a.listing_id}`, u.origin));
    }
  }
  if (ok(l) && db) {
    const a = await load(db, l!);
    if (a) {
      if (!isBot && a.status === 'active') await bump(db, a, 'clicks');
      return NextResponse.redirect(new URL(`/anuncio/${a.id}`, u.origin));
    }
  }
  if (ok(w) && db) {
    const a = await load(db, w!);
    if (a) {
      const { data: l } = await db.from('listings').select('whatsapp,phone').eq('id', a.listing_id).maybeSingle();
      let num = digits(l?.whatsapp) || digits(l?.phone);
      if (num.length === 10) num = `1${num}`;
      if (!isBot && a.status === 'active') {
        // Un toque al botón de WhatsApp cuenta como clic y como chat de WhatsApp.
        await bump(db, a, 'wa_clicks', { clicks: (Number(a.clicks) || 0) + 1 });
      }
      if (num) return NextResponse.redirect(`https://wa.me/${num}?text=${encodeURIComponent(`Hola, vi su anuncio en Pichea: ${a.headline}`)}`);
      return NextResponse.redirect(new URL(`/negocio/${a.listing_id}`, u.origin));
    }
  }
  return NextResponse.redirect(new URL('/', u.origin));
}
