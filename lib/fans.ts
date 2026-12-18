// Avisos a quien guardó un negocio en favoritos (lo "sigue"): ofertas y eventos nuevos.
import { createAdminClient } from '@/lib/supabase/server';

export async function notifyFans(listingId: string | null | undefined, text: string, href: string, skipUser?: string | null) {
  const c = createAdminClient();
  if (!c || !listingId) return;
  const { data } = await c.from('favorites').select('user_id').eq('listing_id', listingId).limit(2000);
  const ids = [...new Set(((data as { user_id: string }[]) || []).map((r) => r.user_id))].filter((u) => u && u !== skipUser);
  for (let i = 0; i < ids.length; i += 500) {
    await c.from('notifications').insert(ids.slice(i, i + 500).map((user_id) => ({ user_id, text: text.slice(0, 300), href })));
  }
  if (ids.length) {
    const { pushToUsers } = await import('@/lib/push');
    await pushToUsers(ids, { title: 'Pichea', body: text.slice(0, 180), url: href });
  }
}
