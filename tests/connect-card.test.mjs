import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanLink, formatContact, formatPhone, makeShareLinks } from '../lib/connect-card.ts';

test('accepts share URLs and refuses unsafe or ambiguous protocols', () => {
  assert.equal(cleanLink('https://www.instagram.com/pichea'), 'https://www.instagram.com/pichea');
  assert.equal(cleanLink('javascript:alert(1)'), null);
  assert.equal(cleanLink('https://user:pass@example.com'), null);
  assert.equal(cleanLink('//example.com'), null);
  assert.equal(cleanLink('https://example.com/a\nnext'), null);
});
test('normalizes work phone numbers without accepting extensions or unusual text', () => {
  assert.equal(formatPhone('(787) 555-0102'), '+17875550102');
  assert.equal(formatPhone('+1 (939) 555-0102'), '+19395550102');
  assert.equal(formatPhone('9395550102ext1'), null);
});
test('separates the stable printed QR, NFC and editable profile paths', () => {
  const a = makeShareLinks('f6dcb99d-994e-49df-941b-7b009319071a', 'el-boricua', 'ana-perez');
  assert.equal(a.profile, 'https://picheapp.com/connect/el-boricua/ana-perez');
  assert.ok(a.qr.endsWith('?from=qr'));
  assert.ok(a.nfc.endsWith('?from=nfc'));
  assert.equal(a.qr.split('?')[0], a.nfc.split('?')[0]);
  assert.throws(() => makeShareLinks('../private','biz','person'), /Invalid/);
});
test('makes vCard entries safe and preserves Unicode', () => {
  const v = formatContact({ name: 'Ana Pérez\nEMAIL:private@example.com', role: 'Ventas; PR', company: 'A & B, LLC', email: 'ana@example.com', telephone: '+17875550102', website: 'https://picheapp.com' });
  assert.match(v,/^BEGIN:VCARD\r\nVERSION:3.0\r\n/);
  assert.ok(v.includes('FN:Ana Pérez\\nEMAIL:private@example.com'));
  assert.ok(!v.includes('\r\nEMAIL:private@example.com'));
  assert.ok(v.includes('TITLE:Ventas\\; PR'));
  assert.ok(v.includes('ORG:A & B\\, LLC'));
  assert.ok(v.includes('EMAIL;TYPE=WORK:ana@example.com'));
  assert.ok(v.endsWith('END:VCARD\r\n'));
});
