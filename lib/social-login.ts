export type SocialProvider = 'apple' | 'google';

const providers = { apple: 'https://appleid.apple.com', google: 'https://accounts.google.com' };

export function safeNext(value?: string | null): string {
  const fallback = '/perfil';
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(value)) return fallback;
  const url = new URL(value, 'https://picheapp.com');
  // Normalizing dot segments can turn a relative URL into a network path.
  if (url.pathname.startsWith('//') || url.pathname === '/auth/callback') return fallback;
  return url.pathname + url.search + url.hash;
}

// Supabase settings can say "enabled" even with only a native Apple ID configured.
// Resolve just the first hop. Never forward browser cookies or follow a remote redirect here.
export async function resolveProvider(provider: SocialProvider, authorizeUrl: string, send = fetch) {
  const response = await send(authorizeUrl, {
    redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(8000),
  });
  const location = response.headers.get('location');
  if (response.status !== 302 || !location || !URL.canParse(location)) return null;
  const url = new URL(location);
  return url.origin === providers[provider] && !url.username && !url.password ? url.href : null;
}

export function isAppCode(value: string | null): value is string {
  return !!value && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

export async function completeLogin(params: URLSearchParams, exchange: (code: string) => Promise<boolean>) {
  const next = safeNext(params.get('next'));
  const code = params.get('code');
  const error = params.get('error') || params.get('error_code');
  if (code && !error) {
    try {
      if (await exchange(code)) return next;
    } catch {
      // Never put the code or provider error in the redirect.
    }
  }
  const reason = error === 'access_denied' ? 'cancelado' : 'enlace';
  return '/entrar?error=' + reason + '&next=' + encodeURIComponent(next);
}
