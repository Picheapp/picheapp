import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export type AppleConfig = { clientId: string; clientSecret: string; key: Buffer };
export type Seal = { tokenCiphertext: string };
type Claims = { iss?: unknown; aud?: unknown; sub?: unknown; nonce?: unknown; exp?: unknown };

function claims(jwt: string): Claims {
  const part = jwt.split('.')[1];
  if (!part || part.length > 16_384) throw new Error('Invalid Apple identity');
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
}

export function validateAppleExchangeIdentity(original: string, exchanged: string, subject: string, rawNonce: string, clientId: string, now = Date.now()) {
  const wantNonce = createHash('sha256').update(rawNonce).digest('hex');
  const a = claims(original);
  const b = claims(exchanged);
  // Supabase verifies the original signature; exchange claims arrive directly from Apple's HTTPS endpoint.
  for (const x of [a,b]) {
    if (x.iss !== 'https://appleid.apple.com' || x.aud !== clientId || x.sub !== subject ||
        typeof x.exp !== 'number' || x.exp <= now / 1000) throw new Error('Invalid Apple identity');
  }
  if (a.nonce !== wantNonce || (b.nonce !== undefined && b.nonce !== wantNonce)) throw new Error('Invalid Apple identity');
}

export function appleConfig(env = process.env): AppleConfig {
  const id = env.APPLE_NATIVE_CLIENT_ID ?? '';
  const secret = env.APPLE_NATIVE_CLIENT_SECRET ?? '';
  const key = env.APPLE_REVOCATION_KEY_V1 ?? '';
  if (!/^[A-Za-z0-9.-]{1,255}$/.test(id) || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(secret) ||
      !/^[A-Za-z0-9+/]{43}=$/.test(key)) throw new Error('Apple authorization unavailable');
  return { clientId: id, clientSecret: secret, key: Buffer.from(key, 'base64') };
}

export function sealAppleToken(token: string, userId: string, cfg: AppleConfig): Seal {
  if (!token || token.length > 8192) throw new Error('Invalid Apple token');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', cfg.key, iv);
  cipher.setAAD(Buffer.from('pichea:apple:v1:' + cfg.clientId + ':' + userId));
  const c = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return { tokenCiphertext: ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), c.toString('base64url')].join('.') };
}

export function openAppleToken(sealed: string, userId: string, cfg: AppleConfig): string {
  const [version,iv,tag,cipher,extra] = sealed.split('.');
  if (version !== 'v1' || !iv || !tag || !cipher || extra !== undefined) throw new Error('Invalid Apple token');
  const decipher = createDecipheriv('aes-256-gcm', cfg.key, Buffer.from(iv,'base64url'));
  decipher.setAAD(Buffer.from('pichea:apple:v1:' + cfg.clientId + ':' + userId));
  decipher.setAuthTag(Buffer.from(tag,'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(cipher,'base64url')),decipher.final()]).toString('utf8');
}

function appleForm(op: 'token'|'revoke', values: Record<string,string>, cfg: AppleConfig, send: typeof fetch) {
  return send('https://appleid.apple.com/auth/' + op, {
    method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: cfg.clientId, client_secret: cfg.clientSecret, ...values }),
  });
}

export async function appleExchange(code: string, cfg: AppleConfig, send = fetch) {
  const r = await appleForm('token', { grant_type:'authorization_code', code }, cfg, send);
  if (!r.ok) throw new Error('Apple exchange failed');
  const x = await r.json() as { id_token?: unknown; refresh_token?: unknown };
  if (typeof x.id_token !== 'string' || typeof x.refresh_token !== 'string' ||
      !x.refresh_token || x.refresh_token.length > 8192 || x.id_token.length > 16384) throw new Error('Apple exchange failed');
  return { identityToken:x.id_token, refreshToken:x.refresh_token };
}

export async function appleRevoke(encrypted: string, userId: string, cfg: AppleConfig, send = fetch) {
  const r = await appleForm('revoke', { token:openAppleToken(encrypted, userId, cfg), token_type_hint:'refresh_token' }, cfg, send);
  if (r.status !== 200) throw new Error('Apple revocation pending');
}
