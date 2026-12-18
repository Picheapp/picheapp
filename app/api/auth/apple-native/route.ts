import { handleAppleNative } from '@/lib/apple-native';
import { appleConfig, appleConfigProblem, appleExchange, sealAppleToken, validateAppleExchangeIdentity } from '@/lib/apple-revocation';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { hasSupabase } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(): Promise<Response> {
  if (hasSupabase && (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY) &&
      process.env.APPLE_NATIVE_AUTH_ENABLED === 'true' &&
      process.env.APPLE_NATIVE_REVOCATION_ENABLED === 'true' &&
      process.env.APPLE_NATIVE_LOGIN_READY === 'true') {
    try {
      appleConfig();
      return new Response(null, { status: 204, headers: {
        'Cache-Control': 'no-store', 'X-Pichea-Apple-Login': 'ready',
      } });
    } catch {
      // Do not reveal private configuration or advertise an unready login; log only which part is off.
      console.error('apple-native not ready:', appleConfigProblem() ?? 'unknown');
    }
  }
  return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request): Promise<Response> {
  if (process.env.APPLE_NATIVE_AUTH_ENABLED !== 'true') {
    return Response.json({ ok: false }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  const capture = process.env.APPLE_NATIVE_REVOCATION_ENABLED === 'true';
  return handleAppleNative(request, async (token, nonce, code) => {
    const writes: Array<() => void> = [];
    const client = await createClient(capture ? (write) => writes.push(write) : undefined);
    if (!client) throw new Error('Apple sign-in unavailable');
    const cfg = capture ? appleConfig() : null;
    const admin = capture ? createAdminClient() : null;
    if (capture && (!cfg || !admin || !code)) throw new Error('Apple sign-in unavailable');
    const { data, error } = await client.auth.signInWithIdToken({ provider: 'apple', token, nonce });
    if (error || !data.session || !data.user) return false;
    if (!capture || !cfg || !admin || !code) return !capture;
    const identity = data.user.identities?.find((i) => i.provider === 'apple');
    const sub = identity?.identity_data?.sub;
    if (typeof sub !== 'string' || !sub) throw new Error('Apple identity unavailable');
    const exchange = await appleExchange(code, cfg);
    validateAppleExchangeIdentity(token, exchange.identityToken, sub, nonce, cfg.clientId);
    const sealed = sealAppleToken(exchange.refreshToken, data.user.id, cfg);
    const { data: saved, error: failed } = await admin.rpc('pichea_store_apple_revocation', {
      p_user: data.user.id, p_token: sealed.tokenCiphertext,
    });
    if (failed || saved !== true) throw new Error('Apple sign-in unavailable');
    // Do not publish application cookies before the code-identity check and encrypted storage finish.
    writes.forEach((write) => write());
    return true;
  }, capture);
}
