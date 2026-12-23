import { randomUUID } from 'node:crypto';
import { createSandbox } from '@/lib/partner-reservations/engine.mjs';
import { createPartnerHandler } from '@/lib/partner-reservations/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
const sandbox = createSandbox({ clock: Date.now, id: randomUUID });
const handler = createPartnerHandler({
  sandbox,
  credentials: process.env.PICHEA_PARTNER_SANDBOX_CREDENTIALS,
  enabled: process.env.NODE_ENV === 'development' && process.env.PICHEA_PARTNER_SANDBOX === '1' && !process.env.VERCEL && !process.env.VERCEL_ENV,
});

function handle(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get('host') ?? '';
  const local = loopback.has(url.hostname) && /^(localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host);
  return handler(request, { allowedHost: local });
}

export { handle as GET, handle as POST, handle as DELETE };
