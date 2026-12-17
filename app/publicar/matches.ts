'use server';
import { db, requireSession } from '@/lib/auth';
import { buscarGoogle } from '@/lib/importer/google';

export async function matches(name:string,town:string) {
  await requireSession('/publicar');
  const c = db();
  if (!c || typeof name !== 'string' || typeof town !== 'string' || name.trim().length < 3 || !town.trim()) return [];
  const results = await buscarGoogle(town.trim().slice(0,70),name.trim().slice(0,120),4);
  const ids = results.map(r=>r.google_place_id).filter((id):id is string=>!!id);
  if (!ids.length) return [];
  const {data} = await c.from('listings').select('id,google_place_id').in('google_place_id',ids).eq('status','approved');
  return results.filter(r=>r.google_place_id).map(r=>({
    id:String(r.google_place_id), title:r.nombre, address:r.direccion, listing:data?.find(x=>x.google_place_id===r.google_place_id)?.id as string|undefined
  }));
}
