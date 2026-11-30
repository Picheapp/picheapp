import { NextResponse } from 'next/server';
import { createAdminClient, getUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id') || '';
  const user = await getUser();
  const db = createAdminClient();
  if (!user || !db || !id) return NextResponse.json({ on: false, auth: Boolean(user) });
  const { data } = await db.from('favorites').select('listing_id').eq('user_id', user.id).eq('listing_id', id).maybeSingle();
  return NextResponse.json({ on: Boolean(data), auth: true });
}

export async function POST(req: Request) {
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  const user = await getUser();
  const db = createAdminClient();
  if (!user) return NextResponse.json({ auth: false }, { status: 401 });
  if (!db || !id) return NextResponse.json({ ok: false }, { status: 400 });
  const { data } = await db.from('favorites').select('listing_id').eq('user_id', user.id).eq('listing_id', id).maybeSingle();
  if (data) await db.from('favorites').delete().eq('user_id', user.id).eq('listing_id', id);
  else await db.from('favorites').insert({ user_id: user.id, listing_id: id });
  return NextResponse.json({ on: !data, auth: true });
}
