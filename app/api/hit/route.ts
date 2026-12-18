import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { recordEvents, TRACK_KINDS } from '@/lib/stats';

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) || null : null);
const isBot = (ua: string) => /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i.test(ua);

/**
 * Cuenta visitas y toques para las estadísticas.
 * Acepta { id, kind } (visita o toque en un negocio), { kind: 'search', ids, q, town } (negocios que salieron en una búsqueda)
 * y { kind: 'visit' } (visita al sitio). "click" sigue funcionando para versiones viejas de la app.
 */
export async function POST(req: Request) {
  try {
    if (isBot(req.headers.get('user-agent') || '')) return NextResponse.json({ ok: true });
    const b = (await req.json()) as { id?: unknown; ids?: unknown; kind?: unknown; q?: unknown; town?: unknown; v?: unknown };
    const kind = b.kind === 'click' ? 'click' : (TRACK_KINDS as readonly string[]).includes(String(b.kind)) ? String(b.kind) : null;
    if (!kind) return NextResponse.json({ ok: false }, { status: 400 });
    const id = clean(b.id, 100);
    const visitor = clean(b.v, 40);
    const town = clean(b.town, 40);

    if (kind === 'search') {
      const q = clean(b.q, 80);
      const ids = Array.isArray(b.ids) ? b.ids.filter((x): x is string => typeof x === 'string' && x.length <= 100).slice(0, 24) : [];
      await recordEvents([
        { listing_id: null, kind: 'query', q, town, visitor, user_id: null },
        ...ids.map((lid) => ({ listing_id: lid, kind: 'search', q, town, visitor, user_id: null })),
      ]);
      return NextResponse.json({ ok: true });
    }

    if (kind === 'visit' || kind === 'query') {
      await recordEvents([{ listing_id: null, kind: 'visit', q: null, town: null, visitor, user_id: null }]);
      return NextResponse.json({ ok: true });
    }

    if (!id) return NextResponse.json({ ok: false }, { status: 400 });
    // Contadores de siempre (views y clicks en la tabla de negocios).
    const db = createAdminClient();
    if (db) await db.rpc('pichea_hit', { p_id: id, p_kind: kind === 'view' ? 'view' : 'click' });
    if (kind !== 'click') await recordEvents([{ listing_id: id, kind, q: null, town: kind === 'view' ? town : null, visitor, user_id: null }]);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
