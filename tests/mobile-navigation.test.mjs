import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mobileAccount } from '../lib/mobile-account.ts';

const read = file => readFileSync(new URL('../'+file, import.meta.url),'utf8');
test('photo comes from account metadata and missing image has initials instead of a fabricated profile', () => {
  assert.deepEqual(mobileAccount({name:'John Paul',picture:'https://example.com/avatar.png'}), {displayName:'John Paul',initials:'JP',avatar:'https://example.com/avatar.png'});
  assert.deepEqual(mobileAccount({name:'María Pérez'}), {displayName:'María Pérez',initials:'MP',avatar:null});
  assert.deepEqual(mobileAccount(null), {displayName:'',initials:'',avatar:null});
});
test('non-HTTPS, credential-bearing, and invalid metadata photos are not rendered', () => {
  for (const avatar_url of ['javascript:alert(1)','data:image/png,not-a-photo','http://example.com/photo','https://user:pass@example.com/photo','invalid']) {
    assert.equal(mobileAccount({avatar_url}).avatar,null);
  }
});
test('mobile header resides once in the shared app shell and keeps desktop header intact', () => {
  const layout=read('app/layout.tsx'), home=read('app/page.tsx'), css=read('components/mobile-navigation.css');
  assert.match(layout,/<DeskHeader\s*\/>/);
  assert.match(layout,/<div className="app">\s*<MobileHeader\s*\/>/);
  assert.doesNotMatch(home,/className="row between home-brand"/);
  assert.match(css,/html:not\(\.app-mode\) \.mobile-head\s*\{display:none\}/);
  assert.match(css,/\.mobile-avatar\s*\{[^}]*border-radius:50%/);
});
test('hamburger has a real modal, account link and all requested modules', () => {
  const header=read('components/MobileHeader.tsx');
  assert.match(header,/\.showModal\(\)/);
  assert.match(header,/aria-expanded=\{open\}/);
  assert.match(header,/href="\/perfil" className="mobile-profile-link"/);
  assert.match(header,/onAuthStateChange/);
  assert.match(header,/\.unsubscribe\(\)/);
  for (const path of ['/radar','/trip','/perfil/calendario','/perfil/alertas','/perfil/reclamaciones','/perfil?tab=ajustes','/mensajes','/perfil?tab=notificaciones']) assert.ok(header.includes(path));
  assert.match(header,/<LanguageToggle\/>/);
  assert.match(header,/<ThemeToggle className="mobile-menu-theme"\/>/);
});
