import test from 'node:test';
import assert from 'node:assert/strict';
import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import { LINK_MAX, readAccount, saveLink } from '../lib/google-wallet.ts';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const json = JSON.stringify({ client_email: 'wallet@demo.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
const card = { id: '11111111-1111-4111-8111-111111111111', name: 'Ana Pérez', role: 'Dueña', company: 'Café La Ceiba', color: '#0f5c5c', logo: 'https://example.com/logo.png', hero: 'https://example.com/portada.jpg', qr: 'https://example.com/q', profile: 'https://example.com/ana', phone: '+17875550102', whatsapp: '+17875550102', email: 'ana@example.com', booking: { es: 'Agendar cita', en: 'Book now', href: 'https://example.com/ana?cita=1' } };
const open = url => JSON.parse(Buffer.from(url.split('/').pop().split('.')[1], 'base64url'));
test('needs a numeric issuer and a real service account key', () => {
  assert.ok(readAccount('3388000000012345678', json));
  for (const [i, k] of [['', json], ['abc', json], ['3388000000012345678', '{}'], ['3388000000012345678', 'x']]) assert.equal(readAccount(i, k), null);
});
test('signs a link Google can verify, and an edited card gets a new id', () => {
  const a = readAccount('3388000000012345678', json), url = saveLink(card, a), [h, b, s] = url.split('/').pop().split('.');
  assert.ok(verify('sha256', Buffer.from(h + '.' + b), createPublicKey(publicKey.export({ type: 'spki', format: 'pem' })), Buffer.from(s, 'base64url')));
  const c = open(url), o = c.payload.genericObjects[0];
  assert.deepEqual([c.aud, c.typ, o.header.defaultValue.value, o.barcode.value, o.classId], ['google', 'savetowallet', 'Ana Pérez', card.qr, c.payload.genericClasses[0].id]);
  assert.notEqual(open(saveLink({ ...card, phone: '+17875550199' }, a)).payload.genericObjects[0].id, o.id);
});
test('stays short enough for browsers and always keeps the full card link', () => {
  const a = readAccount('3388000000012345678', json), long = 'https://project.example.co/storage/v1/object/public/listing-photos/connect-brand/' + 'a'.repeat(60) + '/';
  const url = saveLink({ ...card, name: 'María de los Ángeles Rodríguez Santiago', company: 'Servicios Profesionales del Caribe', logo: long + 'l.png', hero: long + 'h.jpg', profile: 'https://picheapp.com/connect/servicios-profesionales/maria-rodriguez' }, a);
  assert.ok(url.length <= LINK_MAX, String(url.length));
  assert.equal(open(url).payload.genericObjects[0].linksModuleData.uris[0].description, 'Ver tarjeta');
});

test('offers an official localized Google badge on both public and owner cards when configured', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
  const [button, panel] = await Promise.all([read('components/WalletLink.tsx'), read('app/panel/connect/page.tsx')]);
  assert.match(button, /google-wallet-es-us\.svg/);
  assert.match(button, /google-wallet-en-us\.svg/);
  assert.match(panel, /google=\{google\s*\?/);
  for (const lang of ['es', 'en']) assert.match(await read('public/google-wallet-' + lang + '-us.svg'), /^<svg /);
});
