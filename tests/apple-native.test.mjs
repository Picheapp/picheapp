import assert from 'node:assert/strict';
import test from 'node:test';
import { handleAppleNative } from '../lib/apple-native.ts';

const origin = 'https://picheapp.com';
const token = 'header.payload.signature';
const nonce = 'Ab0_-.' + 'a'.repeat(30);
const json = JSON.stringify({ idToken: token, nonce });
const req = (body = json, overrides = {}) => new Request(overrides.url || origin + '/api/auth/apple-native', {
  method: overrides.method || 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', ...overrides.headers },
  ...((overrides.method === 'GET') ? {} : { body }),
});
const denied = () => assert.fail('must not attempt provider sign-in');

test('passes original JWT and raw nonce, returns only minimal no-store success', async () => {
  const result = await handleAppleNative(req(), async (a, b) => {
    assert.equal(a, token); assert.equal(b, nonce); return true;
  });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await result.json(), { ok: true });
});
test('rejects absent/cross-site origin, host spoof, www and HTTP', async () => {
  for (const overrides of [{ headers: { Origin: 'null' } }, { headers: { Origin: 'https://evil.invalid' } },
    { headers: { Origin: 'https://www.picheapp.com' } }, { url: 'http://picheapp.com/api/auth/apple-native' },
    { url: 'https://evil.invalid/api/auth/apple-native' }]) {
    assert.equal((await handleAppleNative(req(json, overrides), denied)).status, 403);
  }
  assert.equal((await handleAppleNative(new Request(origin, { method: 'POST', body: json }), denied)).status, 403);
  assert.equal((await handleAppleNative(req(json, { method: 'GET' }), denied)).status, 405);
});
test('rejects malformed, oversized, non-JSON, weak nonce and unexpected fields', async () => {
  const cases = [['{', 400], [JSON.stringify({ idToken: 'bad', nonce }), 400],
    [JSON.stringify({ idToken: token, nonce: 'too-short' }), 400],
    [JSON.stringify({ idToken: token, nonce, redirect: 'https://evil.invalid' }), 400],
    ['x'.repeat(16_385), 413]];
  for (const [body, status] of cases) assert.equal((await handleAppleNative(req(body), denied)).status, status);
  assert.equal((await handleAppleNative(req(json, { headers: { 'Content-Type': 'text/plain' } }), denied)).status, 415);
  assert.equal((await handleAppleNative(req(json, { headers: { 'Content-Length': '20000' } }), denied)).status, 413);
});
test('normalizes provider and infrastructure errors without exposing details', async () => {
  const rejected = await handleAppleNative(req(), async () => false);
  assert.equal(rejected.status, 401);
  assert.deepEqual(await rejected.json(), { ok: false });
  const down = await handleAppleNative(req(), async () => { throw Error('private error'); });
  assert.equal(down.status, 503);
  assert.deepEqual(await down.json(), { ok: false });
});
