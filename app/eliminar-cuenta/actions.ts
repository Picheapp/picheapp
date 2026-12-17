'use server';

import { redirect } from 'next/navigation';
import { createAdminClient, getUser } from '@/lib/supabase/server';
import { queueAccountDeletion } from '@/lib/account-deletion.mjs';

export async function requestAccountDeletion(form: FormData) {
  const user = await getUser();
  const client = user ? createAdminClient() : null;
  const action = 'privacy.request.delete';
  const result = await queueAccountDeletion({
    form,
    user,
    async find(id) {
      if (!client) throw new Error('missing database');
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const {data, error} = await client.from('audit_log').select('id')
        .eq('actor', id).eq('action', action).gte('created_at', since).limit(1);
      if (error) throw error;
      return Boolean(data?.length);
    },
    async write(id) {
      if (!client) throw new Error('missing database');
      const {error} = await client.from('audit_log').insert({ actor: id, action });
      if (error) throw error;
      try {
        const {data} = await client.from('profiles').select('id').eq('role', 'sysadmin').limit(20);
        if (data?.length) {
          await client.from('notifications').insert(data.map(admin => ({
            user_id: admin.id,
            text: 'Nueva solicitud para eliminar una cuenta. Revísala en Auditoría.',
            href: '/sistema?tab=auditoria',
          })));
        }
      } catch {
        console.error('[privacy] unable to notify operations');
      }
    },
  });
  if (result === 'login') redirect('/entrar?next=%2Feliminar-cuenta');
  redirect('/eliminar-cuenta?estado=' + result);
}
