'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { audit, db, requireSys } from '@/lib/auth';
import { activateAd } from '@/lib/payments';

export async function bulkApprove(f: FormData) {
  const se = await requireSys();
  const c = db();
  if (!c) return;
  const what = String(f.get('what') || '');
  if (what === 'listings') await c.from('listings').update({ status: 'approved' }).eq('status', 'pending');
  else if (what === 'events') await c.from('events').update({ status: 'approved' }).eq('status', 'pending');
  else if (what === 'classifieds') await c.from('classifieds').update({ status: 'approved' }).eq('status', 'pending');
  else if (what === 'ads') {
    const { data, error } = await c.from('ad_campaigns').select('id')
      .eq('status', 'pending').eq('stripe_checkout_required', false);
    if (error) return;
    for (const a of (data as { id: string }[]) || []) await activateAd(a.id);
  } else return;
  await audit(se.user.email, `bulk.approve.${what}`);
  revalidatePath('/sistema');
  revalidatePath('/');
}

export async function saveBrand(f: FormData) {
  const se = await requireSys();
  const c = db();
  if (!c) return;
  const keys = ['home_title', 'home_lead', 'home_search', 'banner'];
  await c.from('settings').upsert(keys.map((k) => ({ key: k, value: String(f.get(k) ?? '').trim().slice(0, 200) })));
  await audit(se.user.email, 'settings.brand');
  revalidatePath('/', 'layout');
  redirect('/sistema?tab=marca&ok=1');
}
