import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { db } from '@/lib/auth';
import { adminId } from '@/lib/importer/admin';
import contenido from '@/lib/contenido-2027-01.json';
import { BGS, planear } from '@/lib/contenido-plan.mjs';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
type Existente = { id: string; name: string; town: string; phone: string | null; whatsapp: string | null; lat: number | null; lng: number | null; photo_url: string | null; claimed: boolean; owner_id: string | null };
type Ficha = { id: string; name: string; type: string; category: string; town: string; address: string; about: string; lat?: number | null; lng?: number | null; phone?: string; website?: string | null; facebook?: string; instagram?: string; photo?: string | null; credit?: string | null };

async function plan(c: NonNullable<ReturnType<typeof db>>) {
  const existentes: Existente[] = [];
  let cursor = '';
  for (;;) {
    const { data, error } = await c.from('listings').select('id,name,town,phone,whatsapp,lat,lng,photo_url,claimed,owner_id').gt('id', cursor).order('id').limit(500);
    if (error || !data) throw new Error('No se pudieron leer las fichas actuales. No se cambió nada.');
    existentes.push(...(data as Existente[]));
    if (data.length < 500) break;
    cursor = data[data.length - 1].id;
  }
  const ids = new Set(existentes.map((e) => e.id));
  const cargadas = [...contenido.lugares, ...contenido.negocios].filter((l) => ids.has(l.id)).length;
  const p = planear(existentes, contenido) as Omit<ReturnType<typeof planear>, 'nuevos'> & { nuevos: Ficha[] };
  return { ...p, total: existentes.length, cargadas };
}

/** Muestra qué haría la carga, sin cambiar nada. */
export async function GET() {
  if (!(await adminId())) return json({ error: 'No autorizado' }, 401);
  const c = db();
  if (!c) return json({ error: 'La base de datos no está conectada.' }, 503);
  try {
    const p = await plan(c);
    return json({ total: p.total, nuevos: p.nuevos.length, completar: p.completa.length, repetidos: p.repetidos, cargadas: p.cargadas });
  } catch (e) { return json({ error: (e as Error).message }, 503); }
}

/** Carga el lote una sola vez. Nunca cambia fichas con dueño ni datos que ya existan. */
export async function POST(req: Request) {
  if (!(await adminId())) return json({ error: 'No autorizado' }, 401);
  if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type') ?? '')) return json({ error: 'Formato inválido.' }, 415);
  const c = db();
  if (!c) return json({ error: 'La base de datos no está conectada.' }, 503);
  const body = await req.json().catch(() => null);
  if (body?.confirmar !== true) return json({ error: 'Confirma la carga.' }, 400);
  let p;
  try { p = await plan(c); } catch (e) { return json({ error: (e as Error).message }, 503); }
  // Si el lote ya entró, no se repite: así no revive una ficha que un admin borró.
  if (p.cargadas > 50) return json({ error: 'Este lote ya se cargó.' }, 409);
  const base = Date.parse('2024-01-01T00:00:00Z');
  const filas = p.nuevos.map((l, i) => ({
    id: l.id, name: l.name, type: l.type, category: l.category, town: l.town, address: l.address, about: l.about,
    bg: BGS[i % BGS.length], featured: false, bookable: false, verified: false, claimed: false, status: 'approved',
    phone: l.phone || null, website: l.website || null, facebook: l.facebook || null, instagram: l.instagram || null,
    photo_url: l.photo || null, photo_credit: l.credit || null, lat: l.lat ?? null, lng: l.lng ?? null,
    created_at: new Date(base - i * 60000).toISOString(),
  }));
  // Una sola instrucción: entran todas o ninguna.
  const { data, error } = await c.from('listings').upsert(filas, { onConflict: 'id', ignoreDuplicates: true }).select('id');
  if (error) return json({ error: 'No se cargó ninguna ficha: ' + error.message }, 500);
  let completadas = 0;
  for (const { id, cambio } of p.completa) {
    let q = c.from('listings').update(cambio).eq('id', id).eq('claimed', false).is('owner_id', null);
    if ('photo_url' in cambio) q = q.is('photo_url', null);
    if ('lat' in cambio) q = q.is('lat', null);
    const r = await q.select('id');
    completadas += r.data?.length ?? 0;
  }
  revalidateTag('listings');
  revalidatePath('/');
  return json({ nuevos: filas.length, guardados: data?.length ?? 0, completadas, repetidos: p.repetidos });
}
