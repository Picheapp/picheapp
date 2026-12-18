const ORIGIN = 'https://picheapp.com';
const MAX_BODY = 16_384;
const MAX_TOKEN = 12_288;

type Exchange = (idToken: string, nonce: string, authorizationCode?: string) => Promise<boolean>;

function response(status: number) {
  return Response.json({ ok: status === 200 }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function handleAppleNative(request: Request, exchange: Exchange, requireCode = false): Promise<Response> {
  if (request.method !== 'POST') return response(405);
  if (request.headers.get('origin') !== ORIGIN || new URL(request.url).origin !== ORIGIN) return response(403);
  if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') return response(415);
  const size = request.headers.get('content-length');
  if (size !== null && (!/^\d{1,6}$/.test(size) || Number(size) > MAX_BODY)) return response(413);
  if (!request.body) return response(400);

  let payload: unknown;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > MAX_BODY) {
        void reader.cancel().catch(() => {});
        return response(413);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return response(400);
  } finally {
    reader.releaseLock();
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return response(400);
  const fields = payload as Record<string, unknown>;
  const allowed = new Set(['idToken', 'nonce', 'authorizationCode']);
  if (Object.keys(fields).some((key) => !allowed.has(key))) return response(400);
  const { idToken, nonce, authorizationCode } = fields;
  if ((requireCode || authorizationCode !== undefined) &&
      (typeof authorizationCode !== 'string' || !/^[A-Za-z0-9._-]{10,2048}$/.test(authorizationCode))) return response(400);
  if (typeof idToken !== 'string' || idToken.length > MAX_TOKEN ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(idToken) ||
      typeof nonce !== 'string' || !/^[A-Za-z0-9._-]{32,128}$/.test(nonce)) return response(400);

  try {
    // The provider verifies the token's signature, audience, expiration and nonce.
    return response(await exchange(idToken, nonce, typeof authorizationCode === 'string' ? authorizationCode : undefined) ? 200 : 401);
  } catch {
    return response(503);
  }
}
