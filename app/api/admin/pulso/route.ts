import { NextResponse } from 'next/server';
import { createAdminClient, getUser, isAdmin as isEnvAdmin } from '@/lib/supabase/server';
import { ACTION_KINDS, ACTION_LABEL, TRACK_KINDS, type ActionKind } from '@/lib/stats';
import { activeBrowsers, canReadPulse, PULSE_ACTION_DAYS, PULSE_MINUTES, puertoRicoMidnight, topPulseActions, type AdminPulseData } from '@/lib/admin-pulse';

export const dynamic = 'force-dynamic';
const PAGE = 500;
const headers = { 'Cache-Control': 'private, no-store, max-age=0' };

async function bounded<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>, pages: number) {
  const result: T[] = [];
  for (let page = 0; page < pages; page++) {
    const from = page * PAGE;
    const { data, error } = await read(from, from + PAGE - 1);
    if (error || !data) return null;
    result.push(...data);
    if (data.length < PAGE) return result;
  }
  // Do not present a potentially partial count or ranking as exact.
  return null;
}

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers });
  const c = createAdminClient();
  if (!c) return NextResponse.json({ error: 'unavailable' }, { status: 503, headers });
  const profile = await c.from('profiles').select('role,banned').eq('id', user.id).maybeSingle();
  if (profile.error) return NextResponse.json({ error: 'unavailable' }, { status: 503, headers });
  if (!canReadPulse(profile.data, isEnvAdmin(user.email))) return NextResponse.json({ error: 'forbidden' }, { status: 403, headers });

  const now = new Date();
  const end = now.toISOString();
  const fiveMinutesAgo = new Date(now.getTime() - PULSE_MINUTES * 60_000).toISOString();
  const actionStart = new Date(now.getTime() - PULSE_ACTION_DAYS * 864e5).toISOString();
  const [recent, visits, published, actions] = await Promise.all([
    bounded((from,to) => c.from('pichea_events').select('visitor,created_at')
      .in('kind', [...TRACK_KINDS]).not('visitor','is',null)
      .gte('created_at',fiveMinutesAgo).lte('created_at',end)
      .order('id',{ascending:false}).range(from,to), 4),
    c.from('pichea_events').select('id',{head:true,count:'exact'}).eq('kind','visit')
      .gte('created_at',puertoRicoMidnight(now)).lte('created_at',end),
    c.from('listings').select('id',{head:true,count:'exact'}).eq('status','approved'),
    bounded((from,to) => c.from('pichea_events').select('kind').in('kind', [...ACTION_KINDS])
      .gte('created_at',actionStart).lte('created_at',end)
      .order('id',{ascending:false}).range(from,to), 12),
  ]);
  const body: AdminPulseData = {
    observed: recent ? activeBrowsers(recent,now) : null,
    visitsToday: visits.error ? null : visits.count,
    published: published.error ? null : published.count,
    actions: actions ? topPulseActions(actions,ACTION_KINDS).map(a=>({...a,label:ACTION_LABEL[a.kind as ActionKind]})) : null,
    checkedAt:end,
  };
  return NextResponse.json(body,{headers});
}
