import { db, type Session } from '@/lib/auth';
import { manageableIds } from '@/lib/team';

export type PL = { id: string; name: string; owner_id: string | null };

/** Negocios que esta persona administra (propios + equipo). */
export async function myListings(se: Session): Promise<PL[]> {
  const c = db();
  if (!c) return [];
  const ids = await manageableIds(se);
  if (!ids.length) return [];
  const { data } = await c.from('listings').select('id,name,owner_id').in('id', ids).order('name');
  return (data as PL[]) || [];
}
