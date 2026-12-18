import { createCipheriv, createDecipheriv, createHash, createPrivateKey, randomBytes, sign } from 'node:crypto';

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

/** Accepts the .p8 as pasted: with or without BEGIN/END lines, Windows line ends or escaped \\n. */
export function applePem(raw: string): string {
  let t = raw.replace(/\\n/g, '\n').replace(/\r/g, '').replace(/^["']|["']$/g, '').trim();
  if (!t) return '';
  const body = t.replace(/-----(BEGIN|END)[A-Z ]*PRIVATE KEY-----/g, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+=*$/.test(body)) return '';
  t = '-----BEGIN PRIVATE KEY-----\n' + (body.match(/.{1,64}/g) ?? []).join('\n') + '\n-----END PRIVATE KEY-----\n';
  return t;
}

// Apple verifies the signature. Avoid advertising a stale or mismatched secret,
// and fall back to signing a fresh one if a Sign in with Apple key is available.
function configuredSecret(env: Record<string, string | undefined>, now: number) {
  const token = env.APPLE_NATIVE_CLIENT_SECRET?.trim();
  if (!token || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
  try {
    const payload = claims(token);
    if (payload.aud === 'https://appleid.apple.com' && payload.sub === env.APPLE_NATIVE_CLIENT_ID?.trim() &&
        typeof payload.exp === 'number' && payload.exp > now / 1000 + 60) return token;
  } catch { /* Malformed JWT. */ }
  return null;
}

/** Names which part of the Apple setup is wrong, never its value. */
export function appleConfigProblem(env: Record<string, string | undefined> = process.env): string | null {
  const out: string[] = [];
  if (!/^[A-Za-z0-9.-]{1,255}$/.test(env.APPLE_NATIVE_CLIENT_ID?.trim() ?? '')) out.push('client_id');
  const key = (env.APPLE_REVOCATION_KEY_V1 ?? '').trim().replace(/^["']|["']$/g, '');
  if (!/^[A-Za-z0-9+/]{43}=$/.test(key)) out.push('revocation_key_format(len=' + key.length + ')');
  if (!configuredSecret(env, Date.now())) {
    if (env.APPLE_NATIVE_CLIENT_SECRET) out.push('invalid_or_expired_secret');
    if (!/^[A-Z0-9]{10}$/.test((env.APPLE_TEAM_ID ?? '').trim())) out.push('team_id');
    if (!/^[A-Z0-9]{10}$/.test((env.APPLE_KEY_ID ?? '').trim())) out.push('key_id');
    const pem = applePem(env.APPLE_NATIVE_PRIVATE_KEY ?? '');
    if (!pem) out.push('private_key_missing_or_not_base64');
    else { try { createPrivateKey(pem); } catch { out.push('private_key_unreadable'); } }
  }
  return out.length ? out.join(',') : null;
}

let cachedSecret: { key: string; value: string; until: number } | null = null;

/** Builds Apple's ES256 client secret from the Sign in with Apple key, so it never expires in Vercel. */
export function appleClientSecret(env: Record<string, string | undefined> = process.env, now = Date.now()): string {
  const given = configuredSecret(env, now);
  if (given) return given;
  const id = env.APPLE_NATIVE_CLIENT_ID?.trim() ?? '';
  const team = (env.APPLE_TEAM_ID ?? '').trim();
  const kid = (env.APPLE_KEY_ID ?? '').trim();
  const pem = applePem(env.APPLE_NATIVE_PRIVATE_KEY ?? '');
  if (!/^[A-Z0-9]{10}$/.test(team) || !/^[A-Z0-9]{10}$/.test(kid) || !pem) {
    throw new Error('Apple authorization unavailable');
  }
  const cacheKey = createHash('sha256').update(id + team + kid + pem).digest('hex');
  if (cachedSecret && cachedSecret.key === cacheKey && cachedSecret.until > now) return cachedSecret.value;
  const iat = Math.floor(now / 1000);
  const enc = (x: object) => Buffer.from(JSON.stringify(x)).toString('base64url');
  const body = enc({ alg: 'ES256', kid }) + '.' + enc({ iss: team, iat, exp: iat + 3600, aud: 'https://appleid.apple.com', sub: id });
  const sig = sign('sha256', Buffer.from(body), { key: createPrivateKey(pem), dsaEncoding: 'ieee-p1363' });
  const value = body + '.' + sig.toString('base64url');
  cachedSecret = { key: cacheKey, value, until: now + 50 * 60 * 1000 };
  return value;
}

export function appleConfig(env = process.env): AppleConfig {
  const id = env.APPLE_NATIVE_CLIENT_ID?.trim() ?? '';
  const key = (env.APPLE_REVOCATION_KEY_V1 ?? '').trim().replace(/^["']|["']$/g, '');
  if (!/^[A-Za-z0-9.-]{1,255}$/.test(id) || !/^[A-Za-z0-9+/]{43}=$/.test(key)) throw new Error('Apple authorization unavailable');
  let secret: string;
  try { secret = appleClientSecret(env); } catch { throw new Error('Apple authorization unavailable'); }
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
