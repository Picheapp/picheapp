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

test('links hub includes a clean QR and robust share controls', () => {
  const page = read('app/links/page.tsx');
  const share = read('app/links/ShareProfile.tsx');
  assert.ok(page.includes('<h1>Pichea Links</h1>'));
  assert.ok(page.includes('QRCode.toDataURL') && page.includes('QRCode.toString') && page.includes('margin: 4'));
  assert.ok(share.includes('navigator.share') && share.includes('navigator.clipboard') && share.includes('AbortError'));
  assert.ok(share.includes('download="pichea-links.png"') && share.includes('download="pichea-links.svg"'));
  assert.ok(read('app/links/links.module.css').includes('prefers-reduced-motion'));
});

test('large official store buttons follow the QR and precede the other links', () => {
  const page = read('app/links/page.tsx');
  const block = page.indexOf('className={styles.storeBlock}');
  assert.ok(block > page.indexOf('</header>') && block < page.indexOf('className={styles.sections}'));
  const stores = page.slice(block, page.indexOf('className={styles.sections}'));
  assert.match(stores, /href=\{STORE_LINKS\.apple\}/);
  assert.match(stores, /href=\{STORE_LINKS\.google\}/);
  assert.ok(stores.includes('/store-badges/app-store-es.svg'));
  assert.ok(stores.includes('/store-badges/google-play-es.png'));
});
