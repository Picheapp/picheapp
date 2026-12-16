import { db, type Session } from '@/lib/auth';

/** IDs de negocios que esta persona puede administrar: los suyos y donde es parte del equipo. */
export async function manageableIds(se: Session): Promise<string[]> {
  const c = db();
  if (!c) return [];
  const email = (se.user.email || '').toLowerCase();
  const [own, team] = await Promise.all([
    c.from('listings').select('id').eq('owner_id', se.user.id),
    email ? c.from('listing_team').select('listing_id').eq('email', email) : Promise.resolve({ data: [] }),
  ]);
  const ids = new Set<string>();
  for (const r of (own.data as { id: string }[]) || []) ids.add(r.id);
  for (const r of (team.data as { listing_id: string }[]) || []) ids.add(r.listing_id);
  return [...ids];
}

/** ¿Puede esta persona administrar este negocio? (dueño, equipo o admin) */
export async function canManage(listingId: string, se: Session): Promise<boolean> {
  if (se.isAdmin) return true;
  const c = db();
  if (!c) return false;
  const { data: l } = await c.from('listings').select('owner_id').eq('id', listingId).maybeSingle();
  if (!l) return false;
  if (l.owner_id === se.user.id) return true;
  const email = (se.user.email || '').toLowerCase();
  if (!email) return false;
  const { data: t } = await c.from('listing_team').select('listing_id').eq('listing_id', listingId).eq('email', email).maybeSingle();
  return Boolean(t);
}
