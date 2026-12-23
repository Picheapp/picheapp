import { NextResponse } from 'next/server';
import { getUser, createAdminClient } from '@/lib/supabase/server';
import { pushConfig } from '@/lib/push';

// Trabajo largo: no depende del límite corto del resto del sitio.
export const maxDuration = 300;

export const dynamic = 'force-dynamic';

/** Estado: si el servidor puede enviar push y cuántos aparatos tiene activados el usuario. */
export async function GET() {
  const user = await getUser();
  const cfg = pushConfig();
  let devices = 0;
  const c = createAdminClient();
  if (user && c) {
    const { count } = await c.from('push_subscriptions').select('id', { count: 'exact', head: true }).eq('user_id', user.id);
    devices = count || 0;
  }
  return NextResponse.json({ ...cfg, devices, signedIn: Boolean(user) });
}

/** Guarda la suscripción de este navegador o teléfono. */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'Entra a tu cuenta primero.' }, { status: 401 });
  const c = createAdminClient();
  if (!c) return NextResponse.json({ error: 'Sin conexión con la base de datos.' }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as {
    kind?: string;
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
    token?: string;
    platform?: string;
  };
  const kind = b.kind === 'fcm' ? 'fcm' : b.kind === 'apns' ? 'apns' : 'web';
  const endpoint = String(kind === 'fcm' ? b.token || '' : b.endpoint || '').slice(0, 1000);
  if (kind === 'web' && (!/^https:\/\//.test(endpoint) || !b.keys?.p256dh || !b.keys?.auth)) {
    return NextResponse.json({ error: 'Suscripción inválida.' }, { status: 400 });
  }
  if (kind !== 'web' && endpoint.length < 20) return NextResponse.json({ error: 'Token inválido.' }, { status: 400 });
  const platform = ['web', 'android', 'ios'].includes(String(b.platform)) ? String(b.platform) : 'web';
  const { error } = await c.from('push_subscriptions').upsert(
    {
      user_id: user.id,
      kind,
      endpoint,
      keys: kind === 'web' ? { p256dh: String(b.keys!.p256dh).slice(0, 200), auth: String(b.keys!.auth).slice(0, 100) } : null,
      platform,
      user_agent: (req.headers.get('user-agent') || '').slice(0, 300),
    },
    { onConflict: 'endpoint' },
  );
  if (error) {
    console.error('push subscribe', error);
    return NextResponse.json({ error: 'No se pudo guardar.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

/** Apaga las notificaciones de este aparato. */
export async function DELETE(req: Request) {
  const user = await getUser();
  const c = createAdminClient();
  if (!user || !c) return NextResponse.json({ ok: true });
  const b = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (b.endpoint) await c.from('push_subscriptions').delete().eq('user_id', user.id).eq('endpoint', b.endpoint);
  return NextResponse.json({ ok: true });
}
