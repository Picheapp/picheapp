import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
test('the public links page points to valid first-party entry routes', () => {
  const page = read('app/links/page.tsx');
  for (const route of ['/publicar', '/entrar', '/mapa', '/noticias', '/prensa']) {
    assert.ok(page.includes("href: '" + route));
    assert.ok(existsSync(new URL('../app' + route + '/page.tsx', import.meta.url)));
  }
  assert.ok(page.includes('/entrar?tipo=usuario&modo=registro'));
  assert.ok(page.includes("publicUrl('/links')"));
  assert.ok(!page.includes('picheahub.com'));
  assert.match(page, /pressArchive\.filter\(item => item\.kind !== 'comunicado'\)/);
});
