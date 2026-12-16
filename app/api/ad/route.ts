import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const ok = (id: string | null) => Boolean(id && /^[0-9a-f-]{36}$/i.test(id));

/** /api/ad?v=<id> cuenta una impresión (pixel); /api/ad?c=<id> cuenta un clic y lleva al negocio. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const v = u.searchParams.get('v');
  const cl = u.searchParams.get('c');
  const db = createAdminClient();
  if (ok(v) && db) {
    const { data } = await db.from('ad_campaigns').select('views').eq('id', v!).maybeSingle();
    if (data) await db.from('ad_campaigns').update({ views: (data.views as number) + 1 }).eq('id', v!);
    return new NextResponse(PIXEL, { headers: { 'content-type': 'image/gif', 'cache-control': 'no-store' } });
  }
  if (ok(cl) && db) {
    const { data } = await db.from('ad_campaigns').select('clicks,listing_id').eq('id', cl!).maybeSingle();
    if (data) {
      await db.from('ad_campaigns').update({ clicks: (data.clicks as number) + 1 }).eq('id', cl!);
      return NextResponse.redirect(new URL(`/negocio/${data.listing_id}`, u.origin));
    }
  }
  return NextResponse.redirect(new URL('/', u.origin));
}
