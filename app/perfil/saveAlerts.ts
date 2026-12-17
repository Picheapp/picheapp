'use server';
import {db,requireSession} from '@/lib/auth';

export async function saveAlerts(f:FormData) {
  const {user} = await requireSession('/perfil?tab=ajustes');
  const c = db();
  if (!c) return 'Vuelve a intentarlo.';
  if (f.has('sms') && !user.phone_confirmed_at || f.has('email') && !user.email_confirmed_at) return 'Verifica primero tus datos de contacto.';
  const {error} = await c.from('alert_preferences').upsert({
    user_id:user.id, sms:f.has('sms') ? user.phone : null, email:f.has('email') ? user.email : null, updated_at:new Date().toISOString()
  });
  return error ? 'No se guardaron los avisos.' : 'Preferencias guardadas.';
}
