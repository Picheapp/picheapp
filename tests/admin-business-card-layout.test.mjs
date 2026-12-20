import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = file => readFileSync(new URL('../'+file, import.meta.url),'utf8');
test('admin listing grid avoids the global multi-column dashboard list', () => {
  const page = read('app/admin/page.tsx');
  assert.match(page, /className="admin-business-list"/);
  assert.doesNotMatch(page, /className="list admin-business-list"/);
  assert.match(page, /<AdminBusinessCard key=\{l\.id\} l=\{l\}/);
});
test('rating metadata, address and moderation actions do not share columns', () => {
  assert.ok(existsSync(new URL('../app/admin/AdminBusinessCard.tsx', import.meta.url)));
  const card = read('app/admin/AdminBusinessCard.tsx');
  const css = read('components/dash.css');
  assert.match(card, /className="admin-business-address">\{l\.address\}/);
  assert.match(card, /className="acts admin-quick-actions"/);
  for (const action of ['approve','reject','verify','feature']) assert.ok(card.includes("action: '"+action+"'"));
  assert.match(css, /\.admin-quick-actions \{[^}]*repeat\(auto-fit,\s*minmax\(/);
  assert.match(css, /\.admin-business-address \{[^}]*overflow-wrap:\s*anywhere/);
  assert.doesNotMatch(css, /\.admin-business-card\s*\{[^}]*200px/);
});
