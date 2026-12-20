import test from 'node:test';
import assert from 'node:assert/strict';
import { downloadRibbonVisible, STORE_LINKS } from '../lib/download-ribbon.ts';
const mobileSafari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1';
const androidChrome = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const desktop = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const browser = userAgent => ({ pathname: '/', userAgent });

test('web ribbon is eligible on desktop, mobile Safari, Chrome Android and Chrome iOS', () => {
  for (const ua of [desktop, mobileSafari, androidChrome, mobileSafari.replace('Version/26.2','CriOS/140.0.0.0')]) {
    assert.equal(downloadRibbonVisible(browser(ua)), true);
  }
});

test('never show inside iOS or Android app shells or installed PWA', () => {
  const uaIOSWebView = mobileSafari.replace('Version/26.2 ','').replace(' Safari/604.1','');
  const uaAndroidWebView = androidChrome.replace('Pixel 9)', 'Pixel 9; wv)').replace('Chrome/', 'Version/4.0 Chrome/');
  for (const env of [
    browser(uaIOSWebView), browser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15'), browser(uaAndroidWebView), browser(androidChrome + ' PicheaApp/6.5.1'),
    { ...browser(mobileSafari), nativePlatform: 'ios' }, { ...browser(androidChrome), nativePlatform: 'android' },
    { ...browser(androidChrome), nativeBridge: true }, { ...browser(mobileSafari), standalone: true },
    { ...browser(desktop), appMode: true }, { ...browser(desktop), embedded: true },
  ]) assert.equal(downloadRibbonVisible(env), false);
});

test('keep transactional/private routes clean and respect session close', () => {
  for (const p of ['/admin/usuarios','/panel','/entrar','/pago/exito','/reserva/123','/mi-oferta/codigo']) {
    assert.equal(downloadRibbonVisible({...browser(desktop), pathname:p}), false);
  }
  assert.equal(downloadRibbonVisible({...browser(desktop), pathname:'/ofertas'}), true);
  assert.equal(downloadRibbonVisible({...browser(desktop), dismissed:true}), false);
});

test('buttons point to the public Apple and Google listings for PICHEA LLC', () => {
  assert.equal(new URL(STORE_LINKS.apple).pathname, '/us/app/pichea/id1562496001');
  assert.equal(new URL(STORE_LINKS.google).searchParams.get('id'), 'com.app.pichea');
});

import { scheduleDownloadRibbonDismissal } from '../lib/download-ribbon.ts';

test('dismisses automatically after five seconds, not before', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let dismissed = 0;
  scheduleDownloadRibbonDismissal(() => { dismissed++; });
  t.mock.timers.tick(4999);
  assert.equal(dismissed, 0);
  t.mock.timers.tick(1);
  assert.equal(dismissed, 1);
});

test('clears automatic dismissal when the ribbon leaves the screen', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const cancel = scheduleDownloadRibbonDismissal(() => assert.fail('dismissal should be canceled'));
  cancel();
  t.mock.timers.tick(5000);
});
