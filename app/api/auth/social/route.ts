import { createClient } from '@/lib/supabase/server';
import { resolveProvider, safeNext } from '@/lib/social-login';

const headers = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  const { origin, searchParams } = new URL(request.url);
  if (request.headers.get('origin') !== origin) return new Response(null, { status: 403, headers });
  const provider = searchParams.get('provider');
  if (provider !== 'google' && provider !== 'apple') return new Response(null, { status: 400, headers });

  const callback = new URL('/auth/callback', origin);
  if (searchParams.get('app') === '1') callback.searchParams.set('app', '1');
  else callback.searchParams.set('next', safeNext(searchParams.get('next')));

  try {
    // Preserve the previous PKCE verifier if starting another provider fails.
    const writes: (() => void)[] = [];
    const client = await createClient(write => writes.push(write));
    if (!client) return new Response(null, { status: 503, headers });
    const { data, error } = await client.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: callback.href,
        queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined,
      },
    });
    if (error || !data.url) return new Response(null, { status: 503, headers });
    const url = await resolveProvider(provider, data.url);
    if (!url) return new Response(null, { status: 503, headers });
    writes.forEach(write => write());
    return Response.json({ url, flowId: data.flowId }, { headers });
  } catch {
    return new Response(null, { status: 502, headers });
  }
}
