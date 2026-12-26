'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db, requireSession } from '@/lib/auth';
import { canManage } from '@/lib/team';
import { cleanAreas } from '@/lib/business-areas';
import { ensureAreasColumn } from '@/lib/areas-db';

/** Guarda las herramientas que el negocio quiere usar en Pichea. */
export async function saveAreas(f: FormData) {
  const listing = String(f.get('listing_id') ?? '').trim().slice(0, 100);
  const se = await requireSession('/panel/areas');
  if (!listing || !(await canManage(listing, se))) redirect('/panel/areas?error=permiso');
  const err = await ensureAreasColumn();
  if (err) redirect(`/panel/areas?negocio=${encodeURIComponent(listing)}&error=db`);
  const areas = cleanAreas(f.getAll('modulos'));
  const c = db();
  if (!c) redirect('/panel/areas?error=db');
  const { error } = await c.from('listings').update({ modules: areas }).eq('id', listing);
  if (error) redirect(`/panel/areas?negocio=${encodeURIComponent(listing)}&error=db`);
  revalidatePath('/panel', 'layout');
  redirect(`/panel/areas?negocio=${encodeURIComponent(listing)}&ok=1`);
}
