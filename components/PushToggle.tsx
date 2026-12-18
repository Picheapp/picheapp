'use client';

import { useEffect, useState } from 'react';

/* Activa las notificaciones push en este aparato:
   - Dentro de la app de las tiendas (Capacitor): en iPhone va directo por Apple; en Android usa Firebase,
     que solo se activa con NEXT_PUBLIC_PUSH_ANDROID=1 (sin google-services.json la app de Android se cerraría).
   - En el navegador usa Web Push (Chrome, Edge, Firefox, Android; en iPhone hay que instalar Pichea en la pantalla de inicio). */

type Cap = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  isPluginAvailable?: (n: string) => boolean;
  Plugins?: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
};

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
const ANDROID_ON = process.env.NEXT_PUBLIC_PUSH_ANDROID === '1';

function cap(): Cap | null {
  return typeof window !== 'undefined' ? ((window as unknown as { Capacitor?: Cap }).Capacitor ?? null) : null;
}
export function isNativeApp() {
  return Boolean(cap()?.isNativePlatform?.());
}
function nativePush() {
  const c = cap();
  if (!c?.isNativePlatform?.()) return null;
  if (c.getPlatform?.() === 'android' && !ANDROID_ON) return null;
  if (c.isPluginAvailable && !c.isPluginAvailable('PushNotifications')) return null;
  return c.Plugins?.PushNotifications ?? null;
}

function b64ToBytes(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
}

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

export type PushState = 'loading' | 'unsupported' | 'ios-install' | 'off' | 'on' | 'denied' | 'not-ready';

export async function pushState(): Promise<PushState> {
  if (nativePush()) {
    const p = await nativePush().checkPermissions();
    if (p.receive === 'denied') return 'denied';
    return localStorage.getItem('pichea-push-native') === '1' && p.receive === 'granted' ? 'on' : 'off';
  }
  if (isNativeApp()) return 'not-ready';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return isIOS() && !standalone() ? 'ios-install' : 'unsupported';
  }
  if (!VAPID) return 'not-ready';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}

export async function enablePush(): Promise<PushState> {
  const np = nativePush();
  if (np) {
    const perm = await np.requestPermissions();
    if (perm.receive !== 'granted') return 'denied';
    await np.removeAllListeners?.();
    await new Promise<void>((resolve) => {
      np.addListener('registration', async (t: { value: string }) => {
        await fetch('/api/push', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            kind: cap()?.getPlatform?.() === 'ios' ? 'apns' : 'fcm',
            token: t.value,
            platform: cap()?.getPlatform?.() || 'android',
          }),
        });
        localStorage.setItem('pichea-push-native', '1');
        resolve();
      });
      np.addListener('registrationError', () => resolve());
      np.addListener('pushNotificationActionPerformed', (a: { notification?: { data?: { url?: string } } }) => {
        const u = a.notification?.data?.url;
        if (u) window.location.href = u;
      });
      np.register();
      setTimeout(resolve, 10000);
    });
    return pushState();
  }
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID) }));
  const j = sub.toJSON();
  const r = await fetch('/api/push', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind: 'web', endpoint: j.endpoint, keys: j.keys, platform: 'web' }),
  });
  if (!r.ok) {
    await sub.unsubscribe().catch(() => {});
    throw new Error((await r.json().catch(() => ({}))).error || 'No se pudo activar.');
  }
  return 'on';
}

async function disablePush() {
  if (nativePush()) {
    await nativePush().unregister?.();
    localStorage.removeItem('pichea-push-native');
    return;
  }
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await fetch('/api/push', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
    await sub.unsubscribe();
  }
}

export default function PushToggle({ compact = false }: { compact?: boolean }) {
  const [st, setSt] = useState<PushState>('loading');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    pushState().then(setSt).catch(() => setSt('unsupported'));
  }, []);

  const on = async () => {
    setBusy(true);
    setMsg('');
    try {
      setSt(await enablePush());
    } catch (e) {
      setMsg((e as Error).message || 'No se pudo activar.');
    }
    setBusy(false);
  };
  const off = async () => {
    setBusy(true);
    await disablePush().catch(() => {});
    setSt('off');
    setBusy(false);
  };
  const test = async () => {
    setBusy(true);
    const r = await fetch('/api/push/prueba', { method: 'POST' }).then((x) => x.json()).catch(() => ({}));
    setMsg(r.sent ? 'Te enviamos una notificación de prueba.' : 'No se pudo enviar la prueba. Intenta de nuevo en un minuto.');
    setBusy(false);
  };

  if (st === 'loading') return null;

  return (
    <div className={`push-card${compact ? ' compact' : ''}`}>
      <span className="push-ic" aria-hidden="true">
        🔔
      </span>
      <div className="push-txt">
        <b>{st === 'on' ? 'Notificaciones activadas' : 'Notificaciones push'}</b>
        <span>
          {st === 'on' && 'Te avisamos al momento de mensajes, reservas, pedidos y ofertas.'}
          {st === 'off' && 'Entérate al momento de mensajes, reservas, pedidos y ofertas, aunque no tengas Pichea abierta.'}
          {st === 'denied' && 'Las bloqueaste. Actívalas en los ajustes del teléfono o del navegador para Pichea.'}
          {st === 'ios-install' && 'En iPhone: toca Compartir y luego "Añadir a pantalla de inicio". Abre Pichea desde ahí y actívalas.'}
          {st === 'unsupported' && 'Este navegador no acepta notificaciones push.'}
          {st === 'not-ready' && 'Muy pronto en esta versión de la app.'}
        </span>
        {msg && <small>{msg}</small>}
      </div>
      {st === 'off' && (
        <button type="button" className="btn-s red" onClick={on} disabled={busy}>
          {busy ? 'Activando…' : 'Activar'}
        </button>
      )}
      {st === 'on' && !compact && (
        <span className="push-acts">
          <button type="button" className="btn-s ghost" onClick={test} disabled={busy}>
            Probar
          </button>
          <button type="button" className="btn-s ghost" onClick={off} disabled={busy}>
            Apagar
          </button>
        </span>
      )}
    </div>
  );
}
