import { NextResponse } from 'next/server';
import { getUser } from '@/lib/supabase/server';
import { pushToUsers } from '@/lib/push';

// Trabajo largo: no depende del límite corto del resto del sitio.
export const maxDuration = 300;

export const dynamic = 'force-dynamic';

/** Manda una notificación de prueba a los aparatos del usuario. */
export async function POST() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Entra a tu cuenta primero.' }, { status: 401 });
  const r = await pushToUsers([user.id], {
    title: '¡Listo! 🔔',
    body: 'Así te van a llegar los avisos de Pichea: mensajes, reservas, pedidos y ofertas.',
    url: '/perfil?tab=notificaciones',
    tag: 'prueba',
  });
  return NextResponse.json(r);
}
