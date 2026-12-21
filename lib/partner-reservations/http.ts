import { timingSafeEqual } from 'node:crypto';
import type { BookingInput, Restaurant, Sandbox } from './engine.mjs';

const tenantPattern = /^(patio-borincano|brisa-del-muelle)$/;
const tokenPattern = /^pichea_test_[a-zA-Z0-9_-]{36,120}$/;
type Credential = { token: string; restaurant: Restaurant; write: boolean };
const MAX_BODY = 1024;
const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' };

function parseCredentials(source: string | undefined): Credential[] {
  if (!source || source.length > 8192) return [];
  try {
    const data: unknown = JSON.parse(source);
    if (!Array.isArray(data) || data.length > 12) return [];
    const tokens = new Set<string>();
    const all: Credential[] = [];
    for (const item of data) {
      if (!item || typeof item.token !== 'string' || !tokenPattern.test(item.token) || typeof item.restaurant !== 'string' || !tenantPattern.test(item.restaurant) || typeof item.write !== 'boolean' || tokens.has(item.token)) return [];
      tokens.add(item.token);
      all.push(item as Credential);
    }
    return all;
  } catch { return []; }
}

const output = (o: object, status = 200) => Response.json(o, { status, headers });
const rejection = (error: string, status: number) => output({ environment: 'sandbox', error }, status);

function authenticate(list: Credential[], request: Request): Credential | null {
  const value = request.headers.get('Authorization') ?? '';
  if (!value.startsWith('Bearer ') || !tokenPattern.test(value.slice(7))) return null;
  const expected = Buffer.from(value.slice(7), 'utf8');
  let match: Credential | null = null;
  for (const cred of list) {
    const known = Buffer.from(cred.token, 'utf8');
    if (known.byteLength === expected.byteLength && timingSafeEqual(known, expected)) match = cred;
  }
  return match;
}

async function input(request: Request): Promise<BookingInput | null> {
  if (request.headers.get('Content-Type')?.split(';')[0]?.trim() !== 'application/json' || !request.body) return null;
  const declared = request.headers.get('Content-Length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BODY)) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let total = 0;
  let text = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY) { await reader.cancel(); return null; }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const raw: unknown = JSON.parse(text);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const object = raw as Record<string, unknown>;
    if (Object.keys(object).some(k => !['date', 'time', 'party'].includes(k)) || typeof object.date !== 'string' || typeof object.time !== 'string' || typeof object.party !== 'number') return null;
    return { date: object.date, time: object.time, party: object.party };
  } catch { return null; }
  finally { reader.releaseLock(); }
}

export function createPartnerHandler({ sandbox, credentials, enabled }: { sandbox: Sandbox; credentials?: string; enabled: boolean }) {
  const list = enabled ? parseCredentials(credentials) : [];
  return async (request: Request, host?: { allowedHost: boolean }): Promise<Response> => {
    if (!enabled || host?.allowedHost === false) return rejection('not-found', 404);
    const user = authenticate(list, request);
    if (!user) return rejection('unauthorized', 401);
    const url = new URL(request.url);
    const segments = url.pathname.split('/').slice(4);
    const [tenant, resource, id] = segments;
    if (tenant !== user.restaurant || !resource || segments.length > 3) return rejection('not-found', 404);
    const environment = 'sandbox';
    if (resource === 'availability' && !id && segments.length === 2 && request.method === 'GET') {
      const params = [...url.searchParams.keys()];
      const party = url.searchParams.get('party') ?? '';
      const date = url.searchParams.get('date') ?? '';
      if (params.length !== 2 || url.searchParams.getAll('date').length !== 1 || url.searchParams.getAll('party').length !== 1 || !/^[1-8]$/.test(party)) return rejection('invalid-parameters', 400);
      const result = sandbox.availability(user.restaurant, date, Number(party));
      return result.ok ? output({ environment, restaurant: tenant, date, party: Number(party), times: result.value }) : rejection('invalid-parameters', 400);
    }
    if (resource !== 'reservations' || url.search) return rejection('not-found', 404);
    if (!user.write) return rejection('insufficient-scope', 403);
    if (segments.length === 2 && request.method === 'POST') {
      const key = request.headers.get('Idempotency-Key') ?? '';
      if (!/^[a-zA-Z0-9_-]{8,120}$/.test(key)) return rejection('idempotency-key-required', 400);
      const payload = await input(request);
      if (!payload) return rejection('invalid-body', 400);
      const result = sandbox.reserve(user.restaurant, payload, key);
      if (!result.ok) return rejection(result.error, result.error === 'test-limit' ? 429 : result.error === 'invalid' ? 400 : 409);
      return output({ environment, restaurant: tenant, reservation: result.value.reservation }, result.value.replay ? 200 : 201);
    }
    if (segments.length === 3 && request.method === 'DELETE' && /^test-[a-zA-Z0-9-]{1,60}$/.test(id)) {
      const result = sandbox.cancel(user.restaurant, id);
      return result.ok ? output({ environment, restaurant: tenant, reservation: result.value }) : rejection('not-found', 404);
    }
    return rejection('not-found', 404);
  };
}
