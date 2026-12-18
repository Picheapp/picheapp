import { createSign, createPrivateKey, sign as edSign } from 'node:crypto';
import http2 from 'node:http2';
import webpush from 'web-push';
import { createAdminClient } from '@/lib/supabase/server';

/**
 * Notificaciones push.
 * - Web (Chrome, Edge, Firefox, Android y iPhone con Pichea instalada en la pantalla de inicio): Web Push con llaves VAPID.
 *   Variables: NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY y VAPID_SUBJECT (mailto:…).
 * - App de Android: Firebase Cloud Messaging. Variable: FIREBASE_SERVICE_ACCOUNT (el JSON de la cuenta de servicio de Firebase).
 * - App de iPhone: directo por Apple (APNs). Variables: APNS_KEY_P8 (contenido del archivo .p8), APNS_KEY_ID, APPLE_TEAM_ID
 *   y, si hace falta, APNS_BUNDLE_ID (por defecto com.pichea.app) y APNS_SANDBOX=1 para probar con Xcode.
 * Si falta una variable, ese tipo de push simplemente no se envía.
 */

export type PushMsg = { title: string; body: string; url?: string | null; tag?: string };

type Sub = { id: string; kind: 'web' | 'fcm' | 'apns'; endpoint: string; keys: { p256dh: string; auth: string } | null };

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://picheapp.com';

let vapidReady: boolean | null = null;
function vapid() {
  if (vapidReady !== null) return vapidReady;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  vapidReady = Boolean(pub && priv);
  if (vapidReady) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:info@picheapp.com', pub!, priv!);
  return vapidReady;
}

const apnsReady = () => Boolean(process.env.APNS_KEY_P8 && process.env.APNS_KEY_ID && process.env.APPLE_TEAM_ID);

export const pushConfig = () => ({
  web: vapid(),
  android: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT),
  ios: apnsReady(),
  native: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT) || apnsReady(),
});

// --- Apple (APNs) por HTTP/2 con token JWT ES256 ---
let apnsJwt: { value: string; at: number } | null = null;
function apnsToken() {
  if (apnsJwt && Date.now() - apnsJwt.at < 40 * 60 * 1000) return apnsJwt.value;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${b64({ alg: 'ES256', kid: process.env.APNS_KEY_ID })}.${b64({ iss: process.env.APPLE_TEAM_ID, iat: Math.floor(Date.now() / 1000) })}`;
  const key = createPrivateKey((process.env.APNS_KEY_P8 || '').replace(/\\n/g, '\n'));
  const sig = edSign('sha256', Buffer.from(unsigned), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  apnsJwt = { value: `${unsigned}.${sig}`, at: Date.now() };
  return apnsJwt.value;
}
function sendApns(token: string, m: PushMsg, url: string): Promise<'ok' | 'gone' | 'fail'> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (r: 'ok' | 'gone' | 'fail') => {
      if (!done) {
        done = true;
        resolve(r);
      }
    };
    try {
      const host = process.env.APNS_SANDBOX === '1' ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com';
      const client = http2.connect(host);
      client.on('error', () => finish('fail'));
      const req = client.request({
        ':method': 'POST',
        ':path': `/3/device/${token}`,
        authorization: `bearer ${apnsToken()}`,
        'apns-topic': process.env.APNS_BUNDLE_ID || 'com.pichea.app',
        'apns-push-type': 'alert',
        'apns-priority': '10',
        'content-type': 'application/json',
      });
      let status = 0;
      let body = '';
      req.on('response', (h) => (status = Number(h[':status'])));
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        client.close();
        finish(status === 200 ? 'ok' : status === 410 || /BadDeviceToken|Unregistered/.test(body) ? 'gone' : 'fail');
      });
      req.on('error', () => finish('fail'));
      req.setTimeout(10000, () => {
        req.close();
        client.close();
        finish('fail');
      });
      req.end(JSON.stringify({ aps: { alert: { title: m.title, body: m.body }, sound: 'default', 'thread-id': m.tag || 'pichea' }, url }));
    } catch (e) {
      console.error('push apns', e);
      finish('fail');
    }
  });
}

// --- Firebase Cloud Messaging (HTTP v1) sin librerías: token OAuth con la cuenta de servicio ---
let fcmToken: { value: string; exp: number; project: string } | null = null;
async function fcmAuth() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  if (fcmToken && fcmToken.exp > Date.now() + 60_000) return fcmToken;
  try {
    const sa = JSON.parse(raw) as { client_email: string; private_key: string; project_id: string };
    const now = Math.floor(Date.now() / 1000);
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })}`;
    const sig = createSign('RSA-SHA256').update(unsigned).sign(sa.private_key.replace(/\\n/g, '\n'), 'base64url');
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${sig}` }),
    });
    const j = (await r.json()) as { access_token?: string; expires_in?: number };
    if (!j.access_token) return null;
    fcmToken = { value: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000, project: sa.project_id };
    return fcmToken;
  } catch (e) {
    console.error('push fcm auth', e);
    return null;
  }
}

/** Envía a una suscripción. Devuelve 'ok', 'gone' (borrarla) o 'fail'. */
async function sendOne(s: Sub, m: PushMsg): Promise<'ok' | 'gone' | 'fail'> {
  const url = m.url ? (m.url.startsWith('http') ? m.url : `${SITE}${m.url}`) : SITE;
  if (s.kind === 'web') {
    if (!vapid() || !s.keys) return 'fail';
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: s.keys },
        JSON.stringify({ title: m.title, body: m.body, url, tag: m.tag }),
        { TTL: 60 * 60 * 24, urgency: 'normal' },
      );
      return 'ok';
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      return code === 404 || code === 410 ? 'gone' : 'fail';
    }
  }
  if (s.kind === 'apns') return apnsReady() ? sendApns(s.endpoint, m, url) : 'fail';
  const auth = await fcmAuth();
  if (!auth) return 'fail';
  try {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${auth.project}/messages:send`, {
      method: 'POST',
      headers: { authorization: `Bearer ${auth.value}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        message: {
          token: s.endpoint,
          notification: { title: m.title, body: m.body },
          data: { url },
          android: { priority: 'high', notification: { color: '#F52235', sound: 'default', tag: m.tag } },
          apns: { payload: { aps: { sound: 'default' } } },
        },
      }),
    });
    if (r.ok) return 'ok';
    const t = await r.text();
    return r.status === 404 || /UNREGISTERED|registration-token-not-registered/i.test(t) ? 'gone' : 'fail';
  } catch {
    return 'fail';
  }
}

async function sendTo(subs: Sub[], m: PushMsg) {
  const c = createAdminClient();
  let sent = 0;
  let failed = 0;
  const gone: string[] = [];
  const okIds: string[] = [];
  // De 50 en 50 para no saturar.
  for (let i = 0; i < subs.length; i += 50) {
    const res = await Promise.all(subs.slice(i, i + 50).map((s) => sendOne(s, m).then((r) => [s.id, r] as const)));
    for (const [id, r] of res) {
      if (r === 'ok') {
        sent++;
        okIds.push(id);
      } else {
        failed++;
        if (r === 'gone') gone.push(id);
      }
    }
  }
  if (c && gone.length) await c.from('push_subscriptions').delete().in('id', gone);
  if (c && okIds.length) await c.from('push_subscriptions').update({ last_ok: new Date().toISOString() }).in('id', okIds.slice(0, 500));
  return { sent, failed };
}

/** Push a uno o varios usuarios. Nunca lanza error: si falla, la notificación dentro de Pichea sigue estando. */
export async function pushToUsers(userIds: string[], m: PushMsg) {
  try {
    const c = createAdminClient();
    const ids = [...new Set(userIds.filter(Boolean))];
    if (!c || !ids.length) return { sent: 0, failed: 0 };
    const { web, native } = pushConfig();
    if (!web && !native) return { sent: 0, failed: 0 };
    const subs: Sub[] = [];
    for (let i = 0; i < ids.length; i += 300) {
      const { data } = await c.from('push_subscriptions').select('id,kind,endpoint,keys').in('user_id', ids.slice(i, i + 300));
      subs.push(...((data as Sub[] | null) || []));
    }
    return await sendTo(subs, m);
  } catch (e) {
    console.error('pushToUsers', e);
    return { sent: 0, failed: 0 };
  }
}

/** Push a todos los que tienen las notificaciones activadas (admin). */
export async function pushToAll(m: PushMsg, audience: 'all' | 'business' = 'all') {
  const c = createAdminClient();
  if (!c) return { sent: 0, failed: 0 };
  const subs: Sub[] = [];
  let from = 0;
  for (;;) {
    let q = c.from('push_subscriptions').select('id,kind,endpoint,keys,user_id').range(from, from + 999);
    if (audience === 'business') {
      const { data: owners } = await c.from('profiles').select('id').in('role', ['business', 'admin']).limit(5000);
      q = q.in('user_id', ((owners as { id: string }[] | null) || []).map((o) => o.id));
    }
    const { data } = await q;
    const rows = (data as Sub[] | null) || [];
    subs.push(...rows);
    if (rows.length < 1000 || audience === 'business') break;
    from += 1000;
  }
  return sendTo(subs, m);
}

/** Título corto para una notificación interna de Pichea. */
export function titleFor(text: string, href?: string | null) {
  const h = href || '';
  if (h.includes('mensajes')) return 'Nuevo mensaje';
  if (h.includes('reserva')) return 'Reservas';
  if (h.includes('pedido')) return 'Pedidos';
  if (h.includes('pago')) return 'Pagos';
  if (h.includes('anuncio')) return 'Tus anuncios';
  if (/rese[ñn]a/i.test(text)) return 'Nueva reseña';
  return 'Pichea';
}
