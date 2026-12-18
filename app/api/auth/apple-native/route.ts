import { handleAppleNative } from '@/lib/apple-native';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  if (process.env.APPLE_NATIVE_AUTH_ENABLED !== 'true') {
    return Response.json({ ok: false }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  return handleAppleNative(request, async (token, nonce) => {
    const client = await createClient();
    if (!client) throw new Error('Apple sign-in unavailable');
    const { data, error } = await client.auth.signInWithIdToken({ provider: 'apple', token, nonce });
    return !error && Boolean(data.session);
  });
}
