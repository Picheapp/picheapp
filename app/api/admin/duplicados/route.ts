import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { db } from '@/lib/auth';
import { adminId } from '@/lib/importer/admin';
import { buscarDuplicados, datosQueFaltan, type Ficha } from '@/lib/duplicados.mjs';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
const COLS = 'id,name,town,address,about,phone,whatsapp,website,hours,lat,lng,photo_url,photo_credit,verified,claimed,owner_id,plan,google_place_id,created_at';

async function pares(c: NonNullable<ReturnType<typeof db>>) {
  const fichas: Ficha[] = [];
  let cursor = '';
  for (;;) {
    const { data, error } = await c.from('listings').select(COLS).eq('status', 'approved').gt('id', cursor).order('id').limit(1000);
    if (error || !data) throw new Error('No se pudieron leer las fichas. No se cambió nada.');
    fichas.push(...(data as unknown as Ficha[]));
    if (data.length < 1000) break;
    cursor = data[data.length - 1].id;
  }
  return { total: fichas.length, pares: buscarDuplicados(fichas) };
}
const corta = (l: Ficha) => ({ id: l.id, name: l.name, town: l.town, address: l.address, phone: l.phone, foto: Boolean(l.photo_url) });

export async function GET() {
  if (!(await adminId())) return json({ error: 'No autorizado' }, 401);
  const c = db();
  if (!c) return json({ error: 'La base de datos no está conectada.' }, 503);
  try {
    const r = await pares(c);
    return json({ total: r.total, pares: r.pares.map((p) => ({ tipo: p.tipo, conservar: corta(p.conservar), repetida: corta(p.repetida) })) });
  } catch (e) { return json({ error: (e as Error).message }, 503); }
}

/** { ids, accion: 'retirar' } quita del directorio; { ids, accion: 'restaurar' } las vuelve a publicar. No borra nada. */
export async function POST(req: Request) {
  if (!(await adminId())) return json({ error: 'No autorizado' }, 401);
  if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type') ?? '')) return json({ error: 'Formato inválido.' }, 415);
  const c = db();
  if (!c) return json({ error: 'La base de datos no está conectada.' }, 503);
  const body = await req.json().catch(() => null);
  const ids: string[] = Array.isArray(body?.ids) ? [...new Set<string>(body.ids.filter((x: unknown): x is string => typeof x === 'string' && x.length <= 200))].slice(0, 200) : [];
  if (!ids.length) return json({ error: 'Selecciona fichas.' }, 400);
  const done: string[] = [];
  if (body.accion === 'restaurar') {
    for (const id of ids) {
      const r = await c.from('listings').update({ status: 'approved' }).eq('id', id).eq('status', 'rejected').select('id');
      if (r.data?.length) done.push(id);
    }
  } else if (body.accion === 'retirar') {
    // Se vuelve a calcular aquí: solo se retira lo que todavía es un duplicado.
    let actuales;
    try { actuales = new Map((await pares(c)).pares.map((p) => [p.repetida.id, p])); } catch (e) { return json({ error: (e as Error).message }, 503); }
    for (const id of ids) {
      const p = actuales.get(id);
      if (!p) continue;
      const r = await c.from('listings').update({ status: 'rejected' }).eq('id', id).eq('status', 'approved').is('owner_id', null).eq('claimed', false).select('id');
      if (!r.data?.length) continue;
      done.push(id);
      const faltan = datosQueFaltan(p.conservar, p.repetida);
      if (Object.keys(faltan).length) {
        let q = c.from('listings').update(faltan).eq('id', p.conservar.id).is('owner_id', null).eq('claimed', false);
        for (const k of Object.keys(faltan)) if (k === 'lat' || k === 'photo_url') q = q.is(k, null);
        await q;
        Object.assign(p.conservar, faltan);
      }
    }
  } else return json({ error: 'Acción inválida.' }, 400);
  revalidateTag('listings');
  revalidatePath('/');
  return json({ ids: done });
}
