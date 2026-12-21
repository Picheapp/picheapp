import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { demoTenant } from '@/lib/partner-reservations/engine.mjs';
import { renderWidget } from '@/lib/partner-reservations/widget';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const safety = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' };

function canPreview() {
  return process.env.VERCEL_ENV === 'preview' || (process.env.NODE_ENV === 'development' && !process.env.VERCEL && !process.env.VERCEL_ENV);
}

export async function GET(_: Request, context: { params: Promise<{ restaurant: string }> }) {
  if (!canPreview()) return new Response(null, { status: 404, headers: safety });
  const { restaurant } = await context.params;
  if (restaurant === 'fixture-engine') {
    const source = await readFile(join(process.cwd(), 'lib', 'partner-reservations', 'engine.mjs'), 'utf8');
    return new Response(source, { headers: { ...safety, 'Content-Type': 'text/javascript; charset=utf-8' } });
  }
  if (!demoTenant(restaurant)) return new Response(null, { status: 404, headers: safety });
  const nonce = randomUUID().replaceAll('-', '');
  const policy = `default-src 'none'; script-src 'self' 'nonce-${nonce}'; style-src 'unsafe-inline'; frame-ancestors 'self'; form-action 'self'; base-uri 'none'`;
  return new Response(renderWidget(restaurant, nonce, Date.now()), {
    headers: { ...safety, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': policy },
  });
}
