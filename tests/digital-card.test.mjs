import test from 'node:test';
import assert from 'node:assert/strict';
import { contactCSV, scanFields } from '../lib/digital-card.ts';
import { hasWallet } from '../lib/digital-wallet.ts';
test('extracts only expected fields and treats scanner output as untrusted', () => {
  assert.deepEqual(scanFields({ name: ' Ana ', job: 42, email: {}, owner_id: 'forged' }), {
    name: 'Ana',
    email: '',
    phone: '',
    company: '',
    job: '',
  });
});
test('CSV protects spreadsheet users and preserves embedded quotes', () => {
  const csv = contactCSV([
    { name: '=2+2', company: 'My "team"', stage: 'new', phone: '+17875550101', source: 'scan', email: null },
  ]);
  assert.ok(csv.includes("'=2+2"));
  assert.ok(csv.includes('My ""team""'));
  assert.ok(csv.includes("'+17875550101"));
});
test('Apple login alone cannot enable pass signing', () => {
  delete process.env.CARD_PASS_ID;
  process.env.APPLE_TEAM_ID = 'example';
  assert.equal(hasWallet(), false);
});
