'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { audit, db, requireSession } from '@/lib/auth';
import { LISTING_TAKEDOWN_PATCH, listingTakedownAllowed, listingTakedownResultUrl } from '@/lib/listing-takedown';

export async function withdrawPublicListing(id: string, source: string | undefined, formData: FormData) {
  const se = await requireSession('/panel?tab=negocios');
  const result = (outcome: 'retirada' | 'error') => listingTakedownResultUrl(source, se.isAdmin, outcome);
  const c = db();
  if (formData.get('confirmar') !== 'retirar' || typeof id !== 'string' || !id || id.length > 100 || !c) redirect(result('error'));

  const { data: listing, error: readError } = await c.from('listings').select('owner_id,status').eq('id', id).maybeSingle();
  if (readError || !listingTakedownAllowed(listing, { userId: se.user.id, isAdmin: se.isAdmin })) redirect(result('error'));

  // Guard the mutation against concurrent moderation or a change in ownership.
  let update = c.from('listings').update(LISTING_TAKEDOWN_PATCH).eq('id', id).eq('status', 'approved');
  if (!se.isAdmin) update = update.eq('owner_id', se.user.id);
  const { data: removed, error } = await update.select('id').maybeSingle();
  if (error || !removed) redirect(result('error'));

  await audit(se.user.email, 'listing.withdraw_public', id);
  for (const path of ['/', '/mapa', '/buscar', '/explorar', '/sitemap.xml', '/guias/restaurantes-caguas', '/guias/restaurantes-san-juan', '/panel', '/admin', '/admin/revisar-fichas', `/negocio/${encodeURIComponent(id)}`]) revalidatePath(path);
  revalidatePath('/explorar/[slug]', 'page');
  revalidatePath('/pueblo/[town]', 'page');
  redirect(result('retirada'));
}
