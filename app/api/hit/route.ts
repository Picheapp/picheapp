import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function POST(req: Request) {
  try {
    const { id, kind } = (await req.json()) as { id?: string; kind?: string };
    if (!id || typeof id !== 'string' || id.length > 100 || !['view', 'click'].includes(kind || '')) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const db = createAdminClient();
    if (db) await db.rpc('pichea_hit', { p_id: id, p_kind: kind });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
