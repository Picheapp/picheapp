'use server';

import { redirect } from 'next/navigation';
import { audit, db, requireAdmin } from '@/lib/auth';
import { pushToAll } from '@/lib/push';

/** El admin manda una notificación push a todos (o solo a negocios). */
export async function sendBroadcast(formData: FormData) {
  const s = await requireAdmin('/admin/push');
  const title = String(formData.get('title') || '').trim().slice(0, 60);
  const body = String(formData.get('body') || '').trim().slice(0, 180);
  let href = String(formData.get('href') || '').trim().slice(0, 300);
  if (href && !href.startsWith('/') && !/^https:\/\//.test(href)) href = '';
  const audience = formData.get('audience') === 'business' ? 'business' : 'all';
  if (!title || !body) redirect('/admin/push?error=vacio');
  const r = await pushToAll({ title, body, url: href || '/', tag: 'anuncio' }, audience);
  const c = db();
  if (c) await c.from('push_broadcasts').insert({ title, body, href: href || null, audience, sent: r.sent, failed: r.failed, created_by: s.user.email ?? null });
  await audit(s.user.email, 'push.broadcast', `${title} → ${r.sent}`);
  redirect(`/admin/push?ok=${r.sent}`);
}
