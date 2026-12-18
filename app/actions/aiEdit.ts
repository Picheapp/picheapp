'use server';

import { revalidatePath } from 'next/cache';
import { db, getSession } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { cleanWeek } from '@/lib/hours';
import { EDIT_KEYS, cleanValue, hoursText, photosOf } from '@/lib/aiEdit';

type Res = { ok: boolean; error?: string };

/** Guarda en la página del negocio los cambios que el dueño aprobó (propuestos por Pichea AI). */
export async function applyAiChanges(id: string, changes: Record<string, unknown>): Promise<Res> {
  const se = await getSession();
  if (!se) return { ok: false, error: 'Entra a tu cuenta.' };
  id = String(id || '').slice(0, 100);
  if (!(await canManage(id, se))) return { ok: false, error: 'Ese negocio no es tuyo.' };
  const c = db();
  if (!c) return { ok: false, error: 'No hay conexión con la base de datos.' };
  const patch: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(changes || {})) {
    if (!EDIT_KEYS.includes(k)) continue;
    const val = cleanValue(k, v);
    if (val === undefined) continue;
    patch[k] = val;
  }
  if (patch.week_hours) {
    const w = cleanWeek(patch.week_hours);
    if (w) patch.hours = hoursText(w);
    else delete patch.week_hours;
  }
  if (!Object.keys(patch).length) return { ok: false, error: 'No hay cambios válidos para guardar.' };
  const { error } = await c.from('listings').update(patch).eq('id', id);
  if (error) return { ok: false, error: 'No se pudo guardar. Intenta otra vez.' };
  revalidatePath(`/negocio/${id}`);
  revalidatePath('/panel/ai');
  return { ok: true };
}

/** Guarda el orden de las fotos: la primera es la portada y las demás van a la galería. Solo acepta fotos que el negocio ya tiene. */
export async function saveListingPhotos(id: string, photos: string[]): Promise<Res> {
  const se = await getSession();
  if (!se) return { ok: false, error: 'Entra a tu cuenta.' };
  id = String(id || '').slice(0, 100);
  if (!(await canManage(id, se))) return { ok: false, error: 'Ese negocio no es tuyo.' };
  const c = db();
  if (!c) return { ok: false, error: 'No hay conexión con la base de datos.' };
  const { data: cur } = await c.from('listings').select('photo_url,gallery,photo_credit').eq('id', id).maybeSingle();
  if (!cur) return { ok: false, error: 'No encontramos el negocio.' };
  const have = new Set(photosOf(cur as { photo_url?: string | null; gallery?: string[] | null }));
  let list = [...new Set((Array.isArray(photos) ? photos : []).map(String))].filter((u) => have.has(u));
  // Una foto con crédito de su autor solo se usa de portada (donde sale el crédito); si deja de ser portada, sale de la página.
  if (cur.photo_credit && list[0] !== cur.photo_url) list = list.filter((u) => u !== cur.photo_url);
  if (!list.length) return { ok: false, error: 'Deja al menos una foto.' };
  const patch: Record<string, unknown> = { gallery: list.slice(1, 13) };
  if (list[0] !== cur.photo_url) Object.assign(patch, { photo_url: list[0], photo_credit: null });
  const { error } = await c.from('listings').update(patch).eq('id', id);
  if (error) return { ok: false, error: 'No se pudo guardar. Intenta otra vez.' };
  revalidatePath(`/negocio/${id}`);
  revalidatePath('/panel/ai');
  return { ok: true };
}
