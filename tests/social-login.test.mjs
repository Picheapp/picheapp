import test from 'node:test';
import assert from 'node:assert/strict';
import { safeNext, resolveProvider, completeLogin, isAppCode } from '../lib/social-login.ts';

test('preserves local routes and rejects unsafe login destinations', () => {
  for (const path of ['/panel?tab=a%20b#fotos', '/entrar/nueva-clave', '/admin', '/']) {
    assert.equal(safeNext(path), path);
  }
  for (const path of [null, '', 'https://other.invalid', 'javascript:alert(1)', '//other.invalid',
    '/\\other.invalid', '/\t/other.invalid', '/..//other.invalid', '/%2e%2e//evil', '/auth/callback?code=old']) {
    assert.equal(safeNext(path), '/perfil');
  }
});

const auth = 'https://example.supabase.co/auth/v1/authorize?provider=google';
const redirect = (url) => new Response(null, {status:302, headers:{Location:url}});
test('starts Apple and Google only on the matching provider, without following redirects', async () => {
  for (const [provider, host] of [['google','accounts.google.com'],['apple','appleid.apple.com']]) {
    const url = 'https://' + host + '/auth?state=abc';
    assert.equal(await resolveProvider(provider, auth, async (input, options) => {
      assert.equal(input, auth);
      assert.equal(options.redirect, 'manual');
      assert.equal(options.cache, 'no-store');
      return redirect(url);
    }), url);
  }
});
test('handles enabled providers missing an OAuth secret, unexpected replies and redirect substitution', async () => {
  for (const response of [
    Response.json({msg:'missing OAuth secret'}, {status:400}), Response.json({}),
    redirect('https://accounts.google.com.fake.invalid'), redirect('https://appleid.apple.com'),
    redirect('http://accounts.google.com'), redirect('https://user@accounts.google.com'),
  ]) assert.equal(await resolveProvider('google', auth, async () => response), null);
});

const success = async () => true;
const next = '/panel?tab=ventas#hoy';
const callback = (query, exchange = success) => completeLogin(new URLSearchParams({ next, ...query }), exchange);
test('requires a real exchange, retains next on failure and never reflects private provider errors', async () => {
  assert.equal(await callback({code:'123'}), next);
  const retry = '/entrar?error=enlace&next=' + encodeURIComponent(next);
  assert.equal(await callback({}), retry);
  assert.equal(await callback({code:'123'}, async () => false), retry);
  assert.equal(await callback({code:'123'}, async () => { throw Error('secret'); }), retry);
  let calls = 0;
  const cancel = await callback({code:'123',error:'access_denied',error_description:'private'}, async () => {calls++;return true;});
  assert.equal(cancel, '/entrar?error=cancelado&next=' + encodeURIComponent(next));
  assert.equal(calls,0);
  assert.equal(await callback({error_code:'unexpected_failure',error_description:'private'}), retry);
  assert.equal(await callback({next:'//other.invalid',code:'123'}), '/perfil');
});
test('only accepts one-time Supabase codes for the mobile handoff', () => {
  assert.ok(isAppCode('12345678-1234-4abc-abcd-123456789abc'));
  for (const code of ['',null,'a.b.c','<script>alert(1)</script>','https://picheapp.com/','x'.repeat(1000)]) {
    assert.equal(isAppCode(code),false);
  }
});
