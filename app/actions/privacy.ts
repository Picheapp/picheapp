'use server';

import { redirect } from 'next/navigation';
import { db, notify, requireSession } from '@/lib/auth';

export async function submitPrivacyRequest(form: FormData) {
  const session = await requireSession('/privacidad#solicitud');
  const kind = String(form.get('kind') || '');
  if (kind !== 'copy' && kind !== 'delete') redirect('/privacidad?error=1#solicitud');

  const client = db();
  if (!client) redirect('/privacidad?error=1#solicitud');
  const action = kind === 'copy' ? 'privacy.request.copy' : 'privacy.request.delete';
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: recent, error: recentError } = await client
    .from('audit_log')
    .select('id')
    .eq('actor', session.user.id)
    .eq('action', action)
    .gte('created_at', since)
    .limit(1);
  if (recentError) {
    console.error('[privacy] request lookup failed:', recentError.message);
    redirect('/privacidad?error=1#solicitud');
  }
  if (recent?.length) redirect('/privacidad?reciente=1#solicitud');

  const { data: request, error } = await client
    .from('audit_log')
    .insert({ actor: session.user.id, action, target: session.user.email || null })
    .select('id')
    .single();
  if (error || !request) {
    console.error('[privacy] request could not be recorded:', error?.message || 'missing request id');
    redirect('/privacidad?error=1#solicitud');
  }

  const { data: admins } = await client.from('profiles').select('id').eq('role', 'sysadmin').limit(20);
  await Promise.all((admins || []).map((admin) => notify(admin.id, 'Nueva solicitud de privacidad para revisar', '/sistema?tab=auditoria')));
  redirect('/privacidad?solicitud=' + encodeURIComponent(String(request.id)) + '#solicitud');
}
