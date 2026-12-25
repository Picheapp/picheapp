import { createPrivateKey, createHash, sign, type KeyObject } from 'node:crypto';

type Account = { issuer: string; email: string; key: KeyObject };
export type GoogleCard = { id: string; name: string; role: string | null; company: string; color: string; logo: string; hero: string | null; qr: string; profile: string; phone: string | null; whatsapp: string | null; email: string | null; booking: { es: string; en: string; href: string } | null };
// Google recomienda no pasar de este largo: algunos navegadores cortan el enlace.
export const LINK_MAX = 1800;

function firstObject(text: string) {
  const start = text.indexOf('{');
  if (start < 0) return null;
  let depth = 0, quoted = false, escaped = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === '"') quoted = false; continue; }
    if (c === '"') quoted = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return text.slice(start, i + 1);
  }
  return null;
}
// Si algo falla, dice qué paso falló, nunca el valor: la llave es secreta.
export function readAccount(issuer = '', json = '', why: (reason: string) => void = () => {}): Account | null {
  if (!/^\d{10,25}$/.test(issuer.trim())) return why('issuer'), null;
  let data: { client_email?: unknown; private_key?: unknown };
  try { data = JSON.parse(json.trim()); } catch {
    // Si el archivo se pegó dos veces o con texto de más, se usa el primer bloque { ... } completo.
    const first = firstObject(json);
    try { data = JSON.parse(first ?? ''); } catch { return why('json (largo ' + json.length + ')'), null; }
  }
  const { client_email: email, private_key } = data ?? {};
  if (typeof email !== 'string' || !email.endsWith('.gserviceaccount.com')) return why('client_email'), null;
  if (typeof private_key !== 'string') return why('private_key falta'), null;
  try {
    const key = createPrivateKey(private_key.replace(/\\n/g, '\n'));
    return key.asymmetricKeyType === 'rsa' ? { issuer: issuer.trim(), email, key } : (why('private_key no es RSA'), null);
  } catch { return why('private_key no se pudo leer'), null; }
}
let cached: Account | null | undefined;
export function googleWallet() {
  if (cached === undefined) cached = process.env.PICHEA_GOOGLE_WALLET_ENABLED === '1' ? readAccount(process.env.PICHEA_GOOGLE_WALLET_ISSUER, process.env.PICHEA_GOOGLE_WALLET_KEY, reason => console.warn('Google Wallet apagado: revisa ' + reason)) : null;
  return cached;
}
const text = (es: string, en = es) => ({ defaultValue: { language: 'es', value: es }, ...(en !== es ? { translatedValues: [{ language: 'en', value: en }] } : {}) });
const picture = (uri: string) => ({ sourceUri: { uri } });

export function saveLink(card: GoogleCard, a: Account, now = Date.now()) {
  // El número cambia con los datos, para que una tarjeta editada se pueda guardar de nuevo.
  const version = createHash('sha256').update(JSON.stringify(card)).digest('hex').slice(0, 8), classId = a.issuer + '.pichea_tarjeta';
  const links = [
    { uri: card.profile, description: 'Ver tarjeta' },
    ...(card.booking ? [{ uri: card.booking.href, description: card.booking.es }] : []),
    ...(card.whatsapp ? [{ uri: 'https://wa.me/' + card.whatsapp.replace(/\D/g, ''), description: 'WhatsApp' }] : []),
    ...(card.phone ? [{ uri: 'tel:' + card.phone, description: 'Llamar' }] : []),
    ...(card.email ? [{ uri: 'mailto:' + card.email, description: 'Email' }] : []),
  ].map((l, i) => ({ id: 'l' + i, ...l }));
  const part = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const build = (count: number, hero: boolean) => {
    const object = { id: a.issuer + '.' + card.id + '-' + version, classId, state: 'ACTIVE', cardTitle: text(card.company), header: text(card.name), ...(card.role ? { subheader: text(card.role) } : {}),
      hexBackgroundColor: card.color, logo: picture(card.logo), ...(hero && card.hero ? { heroImage: picture(card.hero) } : {}), barcode: { type: 'QR_CODE', value: card.qr }, linksModuleData: { uris: links.slice(0, count) } };
    const body = part({ alg: 'RS256', typ: 'JWT' }) + '.' + part({ iss: a.email, aud: 'google', typ: 'savetowallet', iat: Math.floor(now / 1000), origins: [], payload: { genericClasses: [{ id: classId }], genericObjects: [object] } });
    return 'https://pay.google.com/gp/v/save/' + body + '.' + sign('sha256', Buffer.from(body), a.key).toString('base64url');
  };
  // Si no cabe, primero se va la portada y luego los enlaces del final. La tarjeta completa siempre queda.
  let url = build(links.length, true);
  for (let n = links.length; url.length > LINK_MAX && n >= 1; n--) url = build(n, false);
  return url;
}
