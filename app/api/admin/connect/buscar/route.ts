import { getSession, db } from '@/lib/auth';
import { connectEnabled, validCardId } from '@/lib/connect-server';

export const dynamic = 'force-dynamic';
const noCache = { 'Cache-Control': 'private, no-store' };
const send = (body: unknown, status = 200) => Response.json(body, { status, headers: noCache });
// Only letters, numbers and common name/email punctuation, never a raw PostgREST filter.
const term = (value: string) => value.trim().slice(0, 80).replace(/[^\p{L}\p{N}\p{M} @.+’'-]/gu, ' ').replace(/\s+/g, ' ').trim();

export async function GET(request: Request) {
  const s = await getSession();
  if (!connectEnabled() || !s?.isSys || s.profile.banned) return send({ error: 'Sin acceso.' }, 404);
  const c = db();
  if (!c) return send({ error: 'Búsqueda no disponible.' }, 503);
  const params = new URL(request.url).searchParams, mode = params.get('mode'), q = term(params.get('q') || '');
  const owner = params.get('owner') || '';
  if (mode === 'user') {
    if (q.length < 2) return send([]);
    const [names, emails] = await Promise.all([
      c.from('profiles').select('id,full_name,email').not('banned','is',true).ilike('full_name','%' + q + '%').order('id').limit(12),
      c.from('profiles').select('id,full_name,email').not('banned','is',true).ilike('email','%' + q + '%').order('id').limit(12),
    ]);
    if (names.error || emails.error) return send({ error: 'No se pudo buscar usuarios.' }, 503);
    return send([...new Map([...(names.data || []), ...(emails.data || [])].map(u => [u.id,u])).values()].slice(0,12)
      .map(u => ({ id:u.id, label:u.full_name || u.email || 'Usuario sin nombre', detail:u.email && u.email !== u.full_name ? u.email : '' })));
  }
  if (mode !== 'business' || (owner && !validCardId(owner))) return send({ error: 'Búsqueda inválida.' }, 400);
  if (q.length < 2 && !owner) return send([]);
  let query = c.from('listings').select('id,name,town,status,owner_id').order('name').order('id').limit(12);
  if (q.length >= 2) query = query.ilike('name','%' + q + '%');
  if (owner) query = query.eq('owner_id',owner);
  const {data, error} = await query;
  if (error) return send({ error: 'No se pudo buscar negocios.' }, 503);
  if (!data?.length) return send([]);
  const accounts = await c.from('connect_accounts').select('listing_id,enabled').in('listing_id',data.map(x=>x.id));
  if (accounts.error) return send({ error: 'No se pudo verificar el estado de Connect.' }, 503);
  const byId = new Map((accounts.data || []).map(x=>[x.listing_id,x.enabled]));
  return send(data.map(x => ({id:x.id,label:x.name,detail:[x.town,byId.has(x.id) ? byId.get(x.id) ? 'Connect activo' : 'Connect deshabilitado' : 'Sin Connect',!x.owner_id && 'Sin dueño asignado',x.status !== 'approved' && 'Ficha no aprobada'].filter(Boolean).join(' · ')})));
}
